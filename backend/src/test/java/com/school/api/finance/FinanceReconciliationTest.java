package com.school.api.finance;

import com.school.api.common.ConflictException;
import com.school.api.security.audit.AuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FinanceReconciliationTest {

    @Mock
    private FinanceRepository financeRepository;

    @Mock
    private AuditService auditService;

    private PaymentService paymentService;

    @BeforeEach
    void setUp() {
        paymentService = new PaymentService(financeRepository, auditService);
    }

    @Test
    void reversePayment_rejects_total_reversal_above_remaining_balance() {
        FinanceResponse.Payment payment = new FinanceResponse.Payment(
                10L,
                3L,
                7L,
                "Tuition",
                new BigDecimal("500.00"),
                LocalDate.of(2025, 1, 15),
                "RCPT-1001",
                "cash",
                null,
                null,
                null,
                null
        );

        when(financeRepository.findPayment(10L)).thenReturn(Optional.of(payment));
        when(financeRepository.findTotalReversedAmount(10L)).thenReturn(new BigDecimal("150.00"));

        FinanceRequest.ReversePayment request = new FinanceRequest.ReversePayment(
                new BigDecimal("400.00"),
                "Customer requested reversal"
        );

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> paymentService.reversePayment(10L, request, 9L)
        );

        assertEquals(
                "Reversal amount cannot exceed the remaining unpaid balance for this payment.",
                ex.getMessage()
        );
        verify(financeRepository, never()).insertReversal(anyLong(), any(), anyString(), anyLong());
    }

    @Test
    void reversePayment_allows_valid_partial_reversal_and_records_it() {
        FinanceResponse.Payment payment = new FinanceResponse.Payment(
                10L,
                3L,
                7L,
                "Tuition",
                new BigDecimal("500.00"),
                LocalDate.of(2025, 1, 15),
                "RCPT-1001",
                "cash",
                null,
                null,
                null,
                null
        );

        when(financeRepository.findPayment(10L)).thenReturn(Optional.of(payment));
        when(financeRepository.findTotalReversedAmount(10L)).thenReturn(new BigDecimal("150.00"));
        when(financeRepository.insertReversal(10L, new BigDecimal("300.00"), "Customer requested reversal", 9L))
                .thenReturn(Optional.of(88L));

        FinanceResponse.Reversal reversal = paymentService.reversePayment(
                10L,
                new FinanceRequest.ReversePayment(new BigDecimal("300.00"), "Customer requested reversal"),
                9L
        );

        assertEquals(88L, reversal.id());
        assertEquals(new BigDecimal("300.00"), reversal.amount());
        verify(auditService).record(eq("UPDATE"), eq("fee_payment"), eq(10L), anyString(), anyString());
    }
}
