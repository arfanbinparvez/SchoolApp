
package com.school.api.security.auth;

public record SetupResponse(
        long userId,
        String username,
        String recoveryKey
) {}


