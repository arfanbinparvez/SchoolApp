package com.school.api.academic.year;

import java.time.LocalDate;

public record AcademicYear(
    Long id,
    String name,
    LocalDate startDate,
    LocalDate endDate,
    boolean isCurrent
) {}

