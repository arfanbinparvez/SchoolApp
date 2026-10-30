
package com.school.api.auth;

public record SetupResponse(
        long userId,
        String username,
        String recoveryKey
) {}
