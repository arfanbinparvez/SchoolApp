package com.school.api.academic.schoolclass;

public record SchoolClass(
    Long id,
    Integer academicYearId,
    String grade,
    String section,
    int sortOrder,
    boolean isActive,
    int studentCount
) {
    public SchoolClass(Long id, String grade, String section, int sortOrder, boolean isActive) {
        this(id, null, grade, section, sortOrder, isActive, 0);
    }
}

