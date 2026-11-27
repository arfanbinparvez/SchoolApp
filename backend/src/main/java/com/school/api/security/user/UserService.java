package com.school.api.security.user;

import com.school.api.common.BadRequestException;
import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import com.school.api.security.auth.AuthPrincipal;
import com.school.api.security.role.RoleRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;

@Service
public class UserService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository repo;
    private final RoleRepository roles;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public UserService(
            UserRepository repo,
            RoleRepository roles,
            PasswordEncoder passwordEncoder,
            AuditService auditService) {
        this.repo = repo;
        this.roles = roles;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<UserResponse> findAll() {
        return repo.findAll();
    }

    @Transactional(readOnly = true)
    public UserResponse findById(long id) {
        return repo.findById(id)
                .orElseThrow(() -> new NotFoundException("User not found"));
    }

    @Transactional
    public UserResponse create(UserCreateRequest request) {
        String username = request.username().trim();
        String fullName = request.fullName().trim();

        if (repo.findByUsername(username).isPresent()) {
            throw new ConflictException("Username is already in use");
        }

        if (roles.findById(request.roleId()).isEmpty()) {
            throw new NotFoundException("Role not found");
        }

        AuthPrincipal principal = currentPrincipal();
        if (principal == null
                || principal.roleName() == null
                || !principal.roleName().equalsIgnoreCase("Admin")) {
            throw new AccessDeniedException(
                    "Only administrators can create user accounts");
        }

        if (isAdminRole(request.roleId())) {
            throw new ConflictException(
                    "The Admin role cannot be assigned to a user account");
        }

        validatePassword(request.password());

        String passwordHash = passwordEncoder.encode(request.password());
        long userId = repo.insertUser(
                request.roleId(),
                username,
                passwordHash,
                fullName,
                request.isActive()
        );

        repo.insertAccountSecurity(userId);
        repo.insertRecovery(userId, passwordEncoder.encode(generateRecoveryKey()));

        auditService.record(
                "INSERT",
                "app_user",
                userId,
                null,
                "{\"username\":\"" + jsonString(username) + "\",\"full_name\":\"" + jsonString(fullName) + "\"}"
        );

        return findById(userId);
    }

    @Transactional
    public UserResponse update(long id, UserUpdateRequest request) {
        UserResponse existing = findById(id);

        protectAdminTarget(existing);

        AuthPrincipal principal = currentPrincipal();
        if (principal != null && principal.id() == id && !request.isActive()) {
            throw new BadRequestException("You cannot deactivate your own account");
        }

        boolean passwordChange = request.password() != null && !request.password().isBlank();
        if (passwordChange
                && (principal == null
                || principal.roleName() == null
                || !principal.roleName().equalsIgnoreCase("Admin"))) {
            throw new AccessDeniedException(
                    "Only administrators can reset user passwords");
        }

        if (isAdminRole(request.roleId())
                && (existing.roleId() == null || !isAdminRole(existing.roleId()))) {
            throw new ConflictException(
                    "The Admin role cannot be assigned to a user account");
        }

        if (principal != null
                && principal.id() == id
                && "Admin".equalsIgnoreCase(existing.roleName())
                && !request.roleId().equals(existing.roleId())) {
            throw new BadRequestException("You cannot change your own admin role");
        }

        if (roles.findById(request.roleId()).isEmpty()) {
            throw new NotFoundException("Role not found");
        }

        String fullName = request.fullName().trim();
        boolean active = request.isActive();

        if (repo.updateUser(id, request.roleId(), fullName, active) == 0) {
            throw new NotFoundException("User not found");
        }

        if (request.password() != null && !request.password().isBlank()) {
            validatePassword(request.password());
            repo.updatePassword(id, passwordEncoder.encode(request.password()));
        }

        auditService.record(
                "UPDATE",
                "app_user",
                id,
                "{\"full_name\":\"" + jsonString(existing.fullName()) + "\",\"role_id\":" + existing.roleId() + ",\"is_active\":" + existing.active() + "}",
                "{\"full_name\":\"" + jsonString(fullName) + "\",\"role_id\":" + request.roleId() + ",\"is_active\":" + active + "}"
        );

        return findById(id);
    }

    @Transactional
    public void delete(long id) {
        UserResponse existing = findById(id);

        protectAdminTarget(existing);

        AuthPrincipal principal = currentPrincipal();
        if (principal != null && principal.id() == id) {
            throw new BadRequestException("You cannot delete your own account");
        }

        if (repo.deleteUser(id) == 0) {
            throw new NotFoundException("User not found");
        }

        auditService.record(
                "DELETE",
                "app_user",
                id,
                "{\"username\":\"" + jsonString(existing.username()) + "\",\"full_name\":\"" + jsonString(existing.fullName()) + "\"}",
                null
        );
    }

    // Only administrators may modify accounts that hold the Admin role
    private void protectAdminTarget(UserResponse target) {
        AuthPrincipal principal = currentPrincipal();
        if (principal != null
                && target.roleName() != null
                && target.roleName().equalsIgnoreCase("Admin")
                && !principal.roleName().equalsIgnoreCase("Admin")) {
            throw new AccessDeniedException(
                    "Only administrators can modify admin accounts");
        }
    }

    private boolean isAdminRole(long roleId) {
        return roles.findByName("Admin")
                .map(role -> role.id() == roleId)
                .orElse(false);
    }

    private AuthPrincipal currentPrincipal() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof AuthPrincipal principal)) {
            return null;
        }
        return principal;
    }

    private void validatePassword(String password) {
        if (password == null || password.length() < 8 || password.length() > 72) {
            throw new BadRequestException("Password must be 8 to 72 characters");
        }
    }

    private String generateRecoveryKey() {
        byte[] bytes = new byte[18];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String jsonString(String value) {
        if (value == null) {
            return "null";
        }
        StringBuilder result = new StringBuilder();
        for (char ch : value.toCharArray()) {
            switch (ch) {
                case '\\' -> result.append("\\\\");
                case '"' -> result.append("\\\"");
                case '\n' -> result.append("\\n");
                case '\r' -> result.append("\\r");
                case '\t' -> result.append("\\t");
                default -> result.append(ch);
            }
        }
        return result.toString();
    }
}
