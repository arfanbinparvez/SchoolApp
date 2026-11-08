
package com.school.api.security.role;

import com.school.api.security.permission.Permission;

import java.util.List;

public record RoleDetailResponse(
        Long id,
        String name,
        List<Permission> permissions
) {}


