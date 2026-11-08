
package com.school.api.student.movement;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDate;

public record MovementRequest(

        @NotNull
        @Positive
        Integer toClassId,

        @Positive
        Integer toRollNumber,

        @NotNull
        LocalDate movementDate,

        @NotBlank
        String reason,

        String remarks
) {}


