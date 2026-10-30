
package com.school.api.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RecoveryRequest(
        @NotBlank String username,

        @NotBlank
        String recoveryKey,

        @NotBlank
        @Size(min = 12, max = 72)
        String newPassword
) {}
