package com.school.api.student.enrollment;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

public record EnrollmentUpdate(

        @NotNull
        @Positive
        Integer rollNumber,

        @NotNull
        @DecimalMin("0.00")
        BigDecimal concessionAmount,

        String concessionReason,

        String concessionFrequency,

        Integer classId,

        Integer academicYearId,

        String movementType,

        String movementNote

) {}

