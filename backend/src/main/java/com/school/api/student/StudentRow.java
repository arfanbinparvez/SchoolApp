package com.school.api.student;

import java.time.LocalDate;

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
        Long categoryId,
        String categoryName,
        String religion,
        String email,
        LocalDate dateOfAdmission,
        String remarks
) {}