
package com.school.api.security.role;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.util.List;

public record RolePermissionRequest(
        @NotNull
        List<@NotNull @Positive Long> permissionIds
) {}


