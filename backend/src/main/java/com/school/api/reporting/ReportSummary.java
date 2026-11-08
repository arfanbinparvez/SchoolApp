package com.school.api.reporting;

public record ReportSummary(
        String group,
        String title,
        String description,
        Long totalStudents,
        Long activeEnrollments,
        Long totalFamilies,
        Long totalClasses,
        Long totalAcademicYears,
        Long totalUsers,
        Long totalRoutes,
        Long totalFeeKinds
) {}
