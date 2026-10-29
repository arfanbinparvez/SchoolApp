package com.school.api.category;

public record Category(
        Long id,
        String name,
        boolean isActive
) {}