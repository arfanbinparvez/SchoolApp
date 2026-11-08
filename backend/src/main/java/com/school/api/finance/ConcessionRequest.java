package com.school.api.finance;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;
import java.util.List;

public record ConcessionRequest(
        @NotNull
        @NotEmpty
        List<Integer> studentIds,

        @NotNull
        @Positive
        Integer academicYearId,

        @NotNull
        @DecimalMin("0.01")
        BigDecimal amount,

        String frequency,

        String reason

) {}
