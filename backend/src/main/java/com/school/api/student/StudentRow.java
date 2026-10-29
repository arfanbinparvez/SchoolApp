package com.school.api.student;

import java.time.LocalDate;

public record StudentRow(
        Long id,
        Long familyId,
        String admissionNo,
        String name,
        String aadhaarNo,
        String aadhaarShilaNo,
        String penNo,
        String gender,
        LocalDate dateOfBirth,
        Long categoryId,
        String categoryName,
        String religion,
        String email,
        LocalDate dateOfAdmission,
        String remarks
) {}