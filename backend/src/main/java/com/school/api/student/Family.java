package com.school.api.student;

import java.time.LocalDateTime;

public record Family(
        Long id,
        String fatherName,
        String motherName,
        String address,
        String contactNumber,
        String alternateContactNumber,
        LocalDateTime createdAt
) {}

