
package com.school.api.security.auth;

import java.security.Principal;
import java.util.List;

public record AuthPrincipal(
        long id,
        String username,
        String fullName,
        String roleName,
        List<String> permissions
) implements Principal {

    @Override
    public String getName() {
        return username;
    }
}


