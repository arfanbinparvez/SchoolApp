package com.school.api.finance.fees;

import com.school.api.common.BadRequestException;
import com.school.api.finance.FinanceRepository;
import com.school.api.finance.ChargeGenerationService;
import com.school.api.security.audit.AuditService;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FeesServiceTest {

    @Mock
    private FeesRepository feesRepository;

    @Mock
    private FinanceRepository financeRepository;

    @Mock
    private ChargeGenerationService chargeGenerationService;

    @Mock
    private AuditService auditService;

    @Test
    void apply_assignsTheFeeToEveryActiveStudentInTheSelectedClass() {
        FeesService service = new FeesService(feesRepository, financeRepository, chargeGenerationService, auditService);

        when(feesRepository.findActiveClassIdsByIds(List.of(7L), 2025L)).thenReturn(List.of(7L));
        when(feesRepository.insertIfAbsent(7L, 2025L, 3L, new BigDecimal("1000.00"))).thenReturn(Optional.of(12L));
        when(financeRepository.findFeeKind(3L)).thenReturn(Optional.of(new FinanceRepository.FeeKindData(3L, "Tuition", "monthly", true)));
        when(financeRepository.findActiveEnrollmentIdsForClass(7L, 2025L)).thenReturn(List.of(101L, 102L));

        service.apply(new FeesRequest.Apply(
                2025L,
                3L,
                new BigDecimal("1000.00"),
                false,
                List.of(7L)
        ));

        verify(chargeGenerationService).generateDueRecurringChargesForEnrollment(101L);
        verify(chargeGenerationService).generateDueRecurringChargesForEnrollment(102L);
    }

    @Test
    void apply_assignsFeeEvenWhenFeeStructureAlreadyExists() {
        FeesService service = new FeesService(feesRepository, financeRepository, chargeGenerationService, auditService);

        when(feesRepository.findActiveClassIdsByIds(List.of(7L), 2025L)).thenReturn(List.of(7L));
        when(feesRepository.insertIfAbsent(7L, 2025L, 3L, new BigDecimal("1000.00"))).thenReturn(Optional.empty());
        when(feesRepository.findIdByClassAndYearAndKind(7L, 2025L, 3L)).thenReturn(Optional.of(12L));
        when(feesRepository.findById(12L)).thenReturn(Optional.of(new FeesResponse.Fee(
                12L, 7L, "10", "A", 2025L, "2025-2026", 3L, "Tuition", new BigDecimal("900.00")
        )));
        when(financeRepository.findFeeKind(3L)).thenReturn(Optional.of(new FinanceRepository.FeeKindData(3L, "Tuition", "monthly", true)));
        when(financeRepository.findActiveEnrollmentIdsForClass(7L, 2025L)).thenReturn(List.of(101L));

        service.apply(new FeesRequest.Apply(
                2025L,
                3L,
                new BigDecimal("1000.00"),
                false,
                List.of(7L)
        ));

        verify(chargeGenerationService).generateDueRecurringChargesForEnrollment(101L);
    }

    @Test
    void syncEnrollmentFees_assignsAllClassFeesToStudent() {
        FeesService service = new FeesService(feesRepository, financeRepository, chargeGenerationService, auditService);
        when(chargeGenerationService.generateDueRecurringChargesForEnrollment(101L)).thenReturn(3);

        int created = service.syncEnrollmentFees(101L);

        org.junit.jupiter.api.Assertions.assertEquals(3, created);
        verify(chargeGenerationService).generateDueRecurringChargesForEnrollment(101L);
    }

    @Test
    void create_rejectsTransportFeeKind() {
        FeesService service = new FeesService(feesRepository, financeRepository, chargeGenerationService, auditService);
        when(financeRepository.findFeeKind(9L)).thenReturn(Optional.of(
                new FinanceRepository.FeeKindData(9L, "Transport", "monthly", true)));

        BadRequestException exception = assertThrows(
                BadRequestException.class,
                () -> service.create(new FeesRequest.Create(7L, 2025L, 9L, new BigDecimal("1000.00")))
        );

        assertEquals("Transport fee can only be applied through Transport page", exception.getMessage());
    }

    @Test
    void apply_rejectsTransportFeeKind() {
        FeesService service = new FeesService(feesRepository, financeRepository, chargeGenerationService, auditService);
        when(financeRepository.findFeeKind(9L)).thenReturn(Optional.of(
                new FinanceRepository.FeeKindData(9L, "Transport", "monthly", true)));

        BadRequestException exception = assertThrows(
                BadRequestException.class,
                () -> service.apply(new FeesRequest.Apply(
                        2025L, 9L, new BigDecimal("1000.00"), false, List.of(7L)))
        );

        assertEquals("Transport fee can only be applied through Transport page", exception.getMessage());
    }
}
