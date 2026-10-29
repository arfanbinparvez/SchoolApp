package com.school.api.schoolclass;

import jakarta.validation.constraints.NotBlank;

public record ClassRequest(
        @NotBlank String grade,
        String section,
        Integer sortOrder
) {
    public String cleanSection() {
        return section == null || section.isBlank()
                ? null
                : section.trim();
    }
}