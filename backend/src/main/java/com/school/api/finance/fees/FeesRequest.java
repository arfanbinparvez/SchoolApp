package com.school.api.finance.fees;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class FeesRequest {

    private FeesRequest() {}

    // Create a fee structure
    public record Create(

            @NotNull
            @Positive
            Long classId,

            @NotNull
            @Positive
            Long academicYearId,

            @NotNull
            @Positive
            Long feeKindId,

            @NotNull
            @DecimalMin("0.00")
            @Digits(integer = 8, fraction = 2)
            BigDecimal amount

    ) {}

    // Update an existing fee structure
    public record Update(

            @NotNull
            @DecimalMin("0.00")
            @Digits(integer = 8, fraction = 2)
            BigDecimal amount,

            @NotNull
            LocalDate effectiveDate,

            @NotBlank
            @Size(max = 2000)
            String remarks

    ) {}

    // Apply a fee kind to all active classes or selected classes
    public record Apply(

            @NotNull
            @Positive
            Long academicYearId,

            @NotNull
            @Positive
            Long feeKindId,

            @NotNull
            @DecimalMin("0.00")
            @Digits(integer = 8, fraction = 2)
            BigDecimal amount,

            boolean applyToAllClasses,

            List<@NotNull @Positive Long> classIds

    ) {}
}

