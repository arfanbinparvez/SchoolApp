package com.school.api.finance;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertNotNull;

class FinanceDashboardSummaryTest {

    @Test
    void financeDashboardSummaryCanBeCreated() {
        FinanceResponse.DashboardSummary summary = new FinanceResponse.DashboardSummary(
                42L,
                new BigDecimal("12500.00"),
                new BigDecimal("9300.00"),
                new BigDecimal("3200.00"),
                new BigDecimal("3200.00"),
                new BigDecimal("74.40"), null
        );

        assertNotNull(summary);
    }
}
