package com.school.api.schoolclass;

public record SchoolClass(
    Long id,
    String grade,
    String section,
    int sortOrder,
    boolean isActive
) {}