package com.school.api.security.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UserUpdateRequest(
        @NotBlank @Size(max = 100) String fullName,
        @NotNull Long roleId,
        Boolean active
) {
    public boolean isActive() {
        return active == null || active;
    }
}
