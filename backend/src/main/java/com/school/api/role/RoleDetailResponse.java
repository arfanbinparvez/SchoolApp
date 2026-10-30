
package com.school.api.role;

import com.school.api.permission.Permission;

import java.util.List;

public record RoleDetailResponse(
        Long id,
        String name,
        List<Permission> permissions
) {}
