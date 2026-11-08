
package com.school.api.transport.routefare;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public final class RouteFareRequest {

    private RouteFareRequest() {}

    public record Create(

            @NotNull
            @Positive
            Long routeId,

            @NotNull
            @Positive
            Long academicYearId,

            @NotNull
            @Positive
            Long feeKindId,

            @NotNull
            @DecimalMin("0.00")
            @Digits(integer = 8, fraction = 2)
            BigDecimal monthlyFare

    ) {}

    public record Update(

            @NotNull
            @Positive
            Long feeKindId,

            @NotNull
            @DecimalMin("0.00")
            @Digits(integer = 8, fraction = 2)
            BigDecimal monthlyFare,

            @NotNull
            LocalDate effectiveDate,

            @NotBlank
            @Size(max = 2000)
            String remarks

    ) {}
}


