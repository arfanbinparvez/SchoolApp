package com.school.api.security.user;

public record UserResponse(
        Long id,
        String username,
        String fullName,
        Long roleId,
        String roleName,
        boolean active
) {}
