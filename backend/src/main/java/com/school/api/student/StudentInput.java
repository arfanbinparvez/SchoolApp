package com.school.api.student;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.PastOrPresent;
import java.time.LocalDate;

public record StudentInput(

        @NotBlank
        @Size(max = 30)
        String admissionNumber,

        @NotBlank
        @Size(max = 100)
        String name,

        @NotBlank
        @Pattern(
                regexp = "\\d{12}",
                message = "Aadhaar number must be exactly 12 digits"
        )
        String aadhaarNumber,

        @Pattern(
                regexp = "\\d+",
                message = "Aadhaar school number must contain digits only"
        )
        @Size(max = 30)
        String aadhaarShilaNumber,

        @NotBlank
        @Size(max = 20)
        String penNumber,

        @NotBlank
        @Pattern(
                regexp = "Male|Female|Other",
                message = "Gender must be Male, Female, or Other"
        )
        String gender,

        @NotNull
        @Past
        LocalDate dateOfBirth,

        @NotBlank
        @Pattern(
                regexp = "General|SC|ST|OBC|Other",
                message = "Invalid category"
        )
        String category,

        @NotBlank
        @Pattern(
                regexp = "Hindu|Muslim|Christian|Sikh|Buddhist|Jain|Other",
                message = "Invalid religion"
        )
        String religion,

        @Email
        @Size(max = 120)
        String email,

        @NotNull
        @PastOrPresent
        LocalDate dateOfAdmission,

        String remarks

) {}

