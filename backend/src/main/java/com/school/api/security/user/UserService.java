package com.school.api.security.user;

import com.school.api.common.BadRequestException;
import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import com.school.api.security.role.RoleRepository;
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

        if (roles.findById(request.roleId()).isEmpty()) {
            throw new NotFoundException("Role not found");
        }

        String fullName = request.fullName().trim();
        boolean active = request.isActive();

        if (repo.updateUser(id, request.roleId(), fullName, active) == 0) {
            throw new NotFoundException("User not found");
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
