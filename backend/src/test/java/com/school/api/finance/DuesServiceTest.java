package com.school.api.finance;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DuesServiceTest {

    @Mock
    private FinanceRepository repository;

    @Test
    void calculateDues_keepsPreviousEnrollmentBalanceSeparateFromNewEnrollment() {
        LocalDate asOf = LocalDate.of(2026, 4, 1);
        FinanceResponse.EnrollmentInfo previousEnrollment = enrollment(101L, 2025L, 8L, "9");
        FinanceResponse.EnrollmentInfo newEnrollment = enrollment(202L, 2026L, 12L, "10");

        when(repository.findEnrollment(101L)).thenReturn(Optional.of(previousEnrollment));
        when(repository.findEnrollment(202L)).thenReturn(Optional.of(newEnrollment));
        when(repository.findFeeKindBalances(101L, asOf)).thenReturn(List.of(
                new FinanceResponse.FeeKindBalance(
                        4L,
                        "Tuition",
                        new BigDecimal("1500.00"),
                        new BigDecimal("500.00"),
                        BigDecimal.ZERO,
                        new BigDecimal("1000.00")
                )
        ));
        when(repository.findFeeKindBalances(202L, asOf)).thenReturn(List.of());

        DuesService service = new DuesService(repository, null);
        FinanceResponse.DuesSummary previousDues = service.calculateDues(101L, asOf);
        FinanceResponse.DuesSummary newDues = service.calculateDues(202L, asOf);

        assertEquals(new BigDecimal("1000.00"), previousDues.outstandingDues());
        assertEquals(new BigDecimal("0.00"), newDues.outstandingDues());
        verify(repository).findFeeKindBalances(101L, asOf);
        verify(repository).findFeeKindBalances(202L, asOf);
    }

    private FinanceResponse.EnrollmentInfo enrollment(long id, long yearId, long classId, String grade) {
        return new FinanceResponse.EnrollmentInfo(
                id,
                55L,
                "Student",
                "ADM-55",
                yearId,
                "Academic Year " + yearId,
                LocalDate.of(2026, 4, 1),
                classId,
                grade,
                "A",
                BigDecimal.ZERO,
                null,
                "ACTIVE"
        );
    }
}
