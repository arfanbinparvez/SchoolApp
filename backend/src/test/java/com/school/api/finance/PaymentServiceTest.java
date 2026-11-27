package com.school.api.finance;

import com.school.api.common.BadRequestException;
import com.school.api.security.audit.AuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private FinanceRepository repository;

    @Mock
    private AuditService auditService;

    private PaymentService service;

    @BeforeEach
    void setUp() {
        service = new PaymentService(repository, auditService);
        when(repository.lockEnrollmentForPayment(101L)).thenReturn(Optional.of(101L));
        when(repository.findEnrollment(101L)).thenReturn(Optional.of(new FinanceResponse.EnrollmentInfo(
                101L, 55L, "Student", "ADM-55", 2026L, "2026-27", LocalDate.of(2026, 4, 1), 9L,
                "10", "A", BigDecimal.ZERO, null, "ACTIVE"
        )));
    }

    @Test
    void createPayment_allowsAccumulatedDuesForMatchingFeeKind() {
        FinanceRequest.CreatePayment request = payment(3L, "3000.00");
        when(repository.findFeeKind(3L)).thenReturn(Optional.of(new FinanceRepository.FeeKindData(3L, "Tuition", "monthly", true)));
        when(repository.findFeeKindBalances(101L, request.paidOn())).thenReturn(List.of(
                balance(3L, "Tuition", "6000.00", "3000.00", BigDecimal.ZERO, "3000.00"),
                balance(7L, "Transport", "2000.00", "1000.00", BigDecimal.ZERO, "1000.00")
        ));
        when(repository.insertPayment(request)).thenReturn(Optional.of(901L));
        when(repository.findPayment(901L)).thenReturn(Optional.of(new FinanceResponse.Payment(
                901L, 101L, 3L, "Tuition", new BigDecimal("3000.00"), request.paidOn(),
                "RCPT-901", "cash", null, null, null, null
        )));

        FinanceResponse.Payment created = service.createPayment(request);

        assertEquals(3L, created.feeKindId());
        assertEquals(new BigDecimal("3000.00"), created.amount());
        verify(repository).insertPayment(request);
    }

    @Test
    void createPayment_rejectsFeeKindWithoutOutstandingCharges() {
        FinanceRequest.CreatePayment request = payment(2L, "500.00");
        when(repository.findFeeKind(2L)).thenReturn(Optional.of(new FinanceRepository.FeeKindData(2L, "Annual Fee", "yearly", true)));
        when(repository.findFeeKindBalances(101L, request.paidOn())).thenReturn(List.of(
                balance(3L, "Tuition", "1000.00", "0.00", BigDecimal.ZERO, "1000.00"),
                balance(7L, "Transport", "1000.00", "0.00", BigDecimal.ZERO, "1000.00")
        ));

        assertThrows(BadRequestException.class, () -> service.createPayment(request));
        verify(repository, never()).insertPayment(any());
    }

    @Test
    void createPayment_rejectsAmountAboveMatchingFeeKindBalance() {
        FinanceRequest.CreatePayment request = payment(3L, "1000.01");
        when(repository.findFeeKind(3L)).thenReturn(Optional.of(new FinanceRepository.FeeKindData(3L, "Tuition", "monthly", true)));
        when(repository.findFeeKindBalances(101L, request.paidOn())).thenReturn(List.of(
                balance(3L, "Tuition", "1000.00", "0.00", BigDecimal.ZERO, "1000.00")
        ));

        assertThrows(BadRequestException.class, () -> service.createPayment(request));
        verify(repository, never()).insertPayment(any());
    }

    @Test
    void createPayment_allowsZeroConcessionWithoutReason() {
        FinanceRequest.CreatePayment request = payment(3L, "3000.00");
        when(repository.findFeeKind(3L)).thenReturn(Optional.of(new FinanceRepository.FeeKindData(3L, "Tuition", "monthly", true)));
        when(repository.findFeeKindBalances(101L, request.paidOn())).thenReturn(List.of(
                balance(3L, "Tuition", "6000.00", "3000.00", BigDecimal.ZERO, "3000.00"),
                balance(7L, "Transport", "2000.00", "1000.00", BigDecimal.ZERO, "1000.00")
        ));
        when(repository.insertPayment(request)).thenReturn(Optional.of(901L));
        when(repository.findPayment(901L)).thenReturn(Optional.of(new FinanceResponse.Payment(
                901L, 101L, 3L, "Tuition", new BigDecimal("3000.00"), request.paidOn(),
                "RCPT-901", "cash", null, null, null, null
        )));

        FinanceResponse.Payment created = service.createPayment(request);

        assertEquals(3L, created.feeKindId());
        assertEquals(new BigDecimal("3000.00"), created.amount());
        verify(repository).insertPayment(request);
    }

    @Test
    void createPayment_rejectsConcessionAmountWithoutReason() {
        FinanceRequest.CreatePayment request = new FinanceRequest.CreatePayment(
                101L, 3L, new BigDecimal("3000.00"), LocalDate.of(2026, 11, 5),
                "RCPT-3", "cash", null, new BigDecimal("500.00"), null
        );
        when(repository.findFeeKind(3L)).thenReturn(Optional.of(new FinanceRepository.FeeKindData(3L, "Tuition", "monthly", true)));
        when(repository.findFeeKindBalances(101L, request.paidOn())).thenReturn(List.of(
                balance(3L, "Tuition", "6000.00", "3000.00", BigDecimal.ZERO, "3000.00")
        ));

        assertThrows(BadRequestException.class, () -> service.createPayment(request));
        verify(repository, never()).insertPayment(any());
    }

    private FinanceRequest.CreatePayment payment(long feeKindId, String amount) {
        return new FinanceRequest.CreatePayment(
                101L, feeKindId, new BigDecimal(amount), LocalDate.of(2026, 11, 5),
                "RCPT-" + feeKindId, "cash", null, null, null
        );
    }

    private FinanceResponse.FeeKindBalance balance(
            long feeKindId,
            String name,
            String totalCharges,
            String totalPayments,
            BigDecimal concessionAmount,
            String balance) {
        return new FinanceResponse.FeeKindBalance(
                feeKindId,
                name,
                new BigDecimal(totalCharges),
                new BigDecimal(totalPayments),
                concessionAmount,
                new BigDecimal(balance)
        );
    }
}
