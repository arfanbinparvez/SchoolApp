package com.school.api.academic.schoolclass;

import jakarta.validation.constraints.NotBlank;

import java.util.Locale;

public record ClassRequest(
        @NotBlank String grade,
        String section,
        Integer sortOrder,
        Integer academicYearId
) {
    public ClassRequest(String grade, String section, Integer sortOrder) {
        this(grade, section, sortOrder, null);
    }
    public String cleanSection() {
        return section == null || section.isBlank()
                ? null
                : section.trim();
    }

    public String normalizedGrade() {
        return normalizeForComparison(grade);
    }

    public String normalizedSection() {
        return normalizeForComparison(cleanSection());
    }

    private static String normalizeForComparison(String value) {
        if (value == null) {
            return null;
        }
        return value.trim().toLowerCase(Locale.ROOT);
    }
}

