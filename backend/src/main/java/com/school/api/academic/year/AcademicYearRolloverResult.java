package com.school.api.academic.year;

public record AcademicYearRolloverResult(
        long sourceYearId,
        long targetYearId,
        int transferredEnrollments,
        int skippedExistingEnrollments,
        String status
) {}
