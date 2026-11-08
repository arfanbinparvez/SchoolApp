
package com.school.api.student.discontinuation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record ReactivateRequest(

        @NotBlank
        @Size(max = 2000)
        String reason,

        @NotNull
        @Positive
        Integer classId,

        @NotNull
        @Positive
        Integer academicYearId,

        @NotNull
        @Positive
        Integer rollNumber

) {}
