package com.school.api.dashboard;

public record DashboardSummary(
        long totalStudents,
        long activeStudents,
        long totalFamilies,
        long totalClasses,
        long totalAcademicYears,
        long totalUsers,
        long totalRoutes,
        long totalFeeKinds
) {}
