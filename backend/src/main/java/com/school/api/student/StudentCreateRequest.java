package com.school.api.student;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

public record StudentCreateRequest(
        @NotNull @Valid StudentInput details,
        Long existingFamilyId,
        @Valid FamilyInput family
) {}

