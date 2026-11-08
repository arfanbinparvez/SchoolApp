package com.school.api.finance.feekind;

public record FeeKindResponse(

        Long id,
        String name,
        String frequency,
        String description,
        boolean isCompulsory,
        boolean isActive

) {}

