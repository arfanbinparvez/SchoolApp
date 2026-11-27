package com.school.api.student.admission;

import com.school.api.student.StudentCreateRequest;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

public record AdmissionRequest(

        // For a new student
        @Valid
        StudentCreateRequest newStudent,

        // For an already existing student (internal movement)
        String movementAdmissionNumber,

        String movementType,

        String movementNote,

        @NotNull
        @Positive
        Integer classId,

        @NotNull
        @Positive
        Integer academicYearId,

        @Positive
        Integer rollNumber,

        @NotNull
        @DecimalMin("0.00")
        BigDecimal concessionAmount,

        String concessionReason,

        String concessionFrequency

) {}

