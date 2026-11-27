package com.school.api.security.audit;

import com.school.api.security.permission.PermissionRepository;
import com.school.api.security.role.RoleRepository;
import com.school.api.security.role.RoleResponse;
import com.school.api.security.role.RoleService;
import com.school.api.security.user.UserRepository;
import com.school.api.security.user.UserResponse;
import com.school.api.security.user.UserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuditDeleteLoggingTest {

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private AuditService auditService;

    @Mock
    private PermissionRepository permissionRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Test
    void roleDelete_logsDeleteAuditEntry() {
        RoleService service = new RoleService(roleRepository, permissionRepository, auditService);
        when(roleRepository.findById(7L)).thenReturn(Optional.of(new RoleResponse(7L, "MANAGER")));
        when(roleRepository.hasAssignedUsers(7L)).thenReturn(false);

        service.delete(7L);

        verify(auditService).record(
                "DELETE",
                "role",
                7L,
                "{\"name\":\"MANAGER\"}",
                null
        );
    }

    @Test
    void userDelete_logsDeleteAuditEntry() {
        UserService service = new UserService(userRepository, null, passwordEncoder, auditService);
        when(userRepository.findById(9L)).thenReturn(Optional.of(new UserResponse(9L, "a.user", "A User", 2L, "MANAGER", true)));
        when(userRepository.deleteUser(9L)).thenReturn(1);

        service.delete(9L);

        verify(auditService).record(
                "DELETE",
                "app_user",
                9L,
                "{\"username\":\"a.user\",\"full_name\":\"A User\"}",
                null
        );
    }
}
