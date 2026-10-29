package com.school.api.student;

public record StudentListItem(
        Long id,
        String admissionNo,
        String name,
        String className,
        String fatherName,
        String contactNumber,
        boolean hasSiblings
) {}