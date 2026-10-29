package com.school.api.student;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

/**
 * Send exactly one of: existingFamilyId (link to a family)
 * or family (create a new one).
 */
public record StudentCreateRequest(
        @NotNull @Valid StudentInput details,
        Long existingFamilyId,
        @Valid FamilyInput family
) {}