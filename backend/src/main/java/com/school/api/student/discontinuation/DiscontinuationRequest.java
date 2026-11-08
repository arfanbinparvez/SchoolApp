
package com.school.api.student.discontinuation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record DiscontinuationRequest(

        @NotNull
        LocalDate discontinuationDate,

        @NotBlank
        @Size(max = 2000)
        String reason,

        @Size(max = 2000)
        String remarks,

        boolean duesCleared

) {}


