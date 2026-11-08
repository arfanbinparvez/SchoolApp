package com.school.api.finance.feekind;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record FeeKindRequest(

        @NotBlank
        @Size(max = 100)
        String name,

        @NotBlank
        @Pattern(
                regexp = "monthly|quarterly|yearly|one_time",
                message = "Frequency must be monthly, quarterly, yearly, or one_time"
        )
        String frequency,

        String description,

        @NotNull
        Boolean isCompulsory

) {}

