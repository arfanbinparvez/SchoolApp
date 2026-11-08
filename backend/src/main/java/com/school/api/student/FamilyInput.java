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

        @NotBlank
        String address,

        @NotBlank
        @Pattern(
                regexp = "\\d{10}",
                message = "Contact number must be exactly 10 digits"
        )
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

