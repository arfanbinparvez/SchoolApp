package com.school.api.student;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record StudentRow(
        Long id,
        Long familyId,
        String admissionNumber,
        String name,
        String aadhaarNumber,
        String aadhaarShilaNumber,
        String penNumber,
        String gender,
    LocalDate dateOfBirth,
    String category,
    String religion,
        String email,
        LocalDate dateOfAdmission,
        String remarks
) {}
