package com.school.api.finance;

import java.math.BigDecimal;

public record ConcessionResponse(
        long enrollmentId,
        int studentId,
        String studentName,
        String admissionNumber,
        String academicYear,
        BigDecimal amount,
        String frequency,
        String reason

) {}
