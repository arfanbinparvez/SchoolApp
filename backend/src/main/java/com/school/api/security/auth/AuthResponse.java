
package com.school.api.security.auth;

import java.util.List;

public record AuthResponse(
        long id,
        String username,
        String fullName,
        String roleName,
        List<String> permissions
) {}


