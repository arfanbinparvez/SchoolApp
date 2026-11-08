package com.school.api.dashboard;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertNotNull;

class DashboardServiceTest {

    @Test
    void dashboardSummaryCanBeCreated() {
        DashboardSummary summary = new DashboardSummary(
                10L,
                5L,
                3L,
                2L,
                8L,
                1L,
                4L,
                7L
        );

        assertNotNull(summary);
    }
}
