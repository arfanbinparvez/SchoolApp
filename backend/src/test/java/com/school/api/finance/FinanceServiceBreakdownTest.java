package com.school.api.finance;

import com.school.api.common.BadRequestException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FinanceServiceBreakdownTest {

    @Mock
    private FinanceRepository repository;

    @Test
    void findDashboardBreakdown_returnsLabelTotalAndItemsForPayments() {
        when(repository.findDashboardBreakdown("payments")).thenReturn(List.of(
                new FinanceResponse.DashboardLineItem(1L, "Ada", "ADM-1", "9", "A", "2025-26", null, new BigDecimal("6000.00")),
                new FinanceResponse.DashboardLineItem(2L, "Ben", "ADM-2", "9", "B", "2025-26", null, new BigDecimal("5000.00"))
        ));

        FinanceService service = new FinanceService(null, null, null, repository);
        FinanceResponse.DashboardBreakdown breakdown = service.findDashboardBreakdown("payments");

        assertEquals("payments", breakdown.metric());
        assertEquals("Collected", breakdown.label());
        assertEquals(new BigDecimal("11000.00"), breakdown.total());
        assertEquals(2, breakdown.items().size());
        verify(repository).findDashboardBreakdown("payments");
    }

    @Test
    void findDashboardBreakdown_rejectsInvalidMetric() {
        FinanceService service = new FinanceService(null, null, null, repository);
        assertThrows(BadRequestException.class, () -> service.findDashboardBreakdown("bogus"));
    }
}
