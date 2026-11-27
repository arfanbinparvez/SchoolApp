package com.school.api.student;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record FamilyInput(

        @NotBlank
        @Size(max = 100)
        String fatherName,

        @NotBlank
        @Size(max = 100)
        String motherName,

        String address,

        String contactNumber,

        @Pattern(
                regexp = "\\d{10}",
                message = "Alternate contact must be exactly 10 digits"
        )
        @Size(max = 15)
        String alternateContactNumber

) {
    public FamilyInput {
        if (alternateContactNumber != null
                && alternateContactNumber.isBlank()) {
            alternateContactNumber = null;
        }
    }
}

