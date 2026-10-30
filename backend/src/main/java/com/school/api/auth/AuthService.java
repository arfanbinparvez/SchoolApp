
package com.school.api.auth;

import com.school.api.common.BadRequestException;
import com.school.api.common.ConflictException;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;

@Service
public class AuthService {

    private static final String SUPER_ADMIN = "SUPER_ADMIN";

    private static final SecureRandom RANDOM = new SecureRandom();

    private final AuthRepository repo;
    private final PasswordEncoder passwordEncoder;

    public AuthService(
            AuthRepository repo,
            PasswordEncoder passwordEncoder) {

        this.repo = repo;
        this.passwordEncoder = passwordEncoder;
    }

    // Check whether first-run setup is required
    @Transactional(readOnly = true)
    public boolean isSetupRequired() {
        return repo.countUsers() == 0;
    }

    // First-run Super Admin setup
    @Transactional
    public SetupResponse setup(SetupRequest request) {

        // Serialize simultaneous first-run setup requests
        repoLock();

        if (repo.countUsers() > 0) {
            throw new ConflictException(
                    "Initial setup has already been completed");
        }

        String username = request.username().trim();
        String fullName = request.fullName().trim();

        validatePassword(request.password());

        long roleId = repo.findSuperAdminRoleId()
                .orElseThrow(() -> new IllegalStateException(
                        "SUPER_ADMIN role is missing from the database"));

        String passwordHash =
                passwordEncoder.encode(request.password());

        long userId = repo.insertUser(
                roleId,
                username,
                passwordHash,
                fullName
        );

        repo.insertAccountSecurity(userId);

        String recoveryKey = generateRecoveryKey();

        String recoveryKeyHash =
                passwordEncoder.encode(recoveryKey);

        repo.insertRecovery(userId, recoveryKeyHash);

        return new SetupResponse(
                userId,
                username,
                recoveryKey
        );
    }

    // Login
    @Transactional(noRollbackFor = ResponseStatusException.class)
        public AuthPrincipal login(LoginRequest request) {
        String username = request.username().trim();

        AuthRepository.Account account = repo
                .findByUsername(username)
                .orElseThrow(() -> invalidLogin());

        if (!account.isActive()) {
            throw invalidLogin();
        }

        if (repo.isLoginLocked(account.id())) {
            throw new ResponseStatusException(
                    HttpStatus.LOCKED,
                    "Account is temporarily locked. Try again later.");
        }

        if (!passwordEncoder.matches(
                request.password(),
                account.passwordHash())) {

            boolean locked =
                    repo.recordFailedLogin(account.id());

            if (locked) {
                throw new ResponseStatusException(
                        HttpStatus.LOCKED,
                        "Too many failed attempts. Account locked for 15 minutes.");
            }

            throw invalidLogin();
        }

        repo.resetLoginAttempts(account.id());

        List<String> permissions =
                repo.findPermissionCodes(account.roleId());

        return new AuthPrincipal(
                account.id(),
                account.username(),
                account.fullName(),
                account.roleName(),
                permissions
        );
    }

    // Recover account using recovery key
    @Transactional(
    noRollbackFor = {
        ResponseStatusException.class,
        BadRequestException.class
    })
    public String recover(RecoveryRequest request) {

        String username = request.username().trim();

        AuthRepository.Account account = repo
                .findByUsername(username)
                .orElseThrow(() -> invalidRecovery());

        if (!account.isActive()) {
            throw invalidRecovery();
        }

        if (repo.isRecoveryLocked(account.id())) {
            throw new ResponseStatusException(
                    HttpStatus.LOCKED,
                    "Recovery is temporarily locked. Try again later.");
        }

        String storedHash = repo.findRecoveryHash(account.id())
                .orElseThrow(() -> invalidRecovery());

        if (!passwordEncoder.matches(
                request.recoveryKey(),
                storedHash)) {

            boolean locked =
                    repo.recordFailedRecovery(account.id());

            if (locked) {
                throw new ResponseStatusException(
                        HttpStatus.LOCKED,
                        "Too many failed recovery attempts. Try again after 15 minutes.");
            }

            throw invalidRecovery();
        }

        validatePassword(request.newPassword());

        // Change password
        String newPasswordHash =
                passwordEncoder.encode(request.newPassword());

        repo.updatePassword(
                account.id(),
                newPasswordHash
        );

        // Generate a new single-use recovery key
        String newRecoveryKey = generateRecoveryKey();

        String newRecoveryHash =
                passwordEncoder.encode(newRecoveryKey);

        repo.rotateRecoveryKey(
                account.id(),
                newRecoveryHash
        );

        // Clear login lockout after successful recovery
        repo.resetLoginAttempts(account.id());

        return newRecoveryKey;
    }

    // Validate BCrypt input length
    private void validatePassword(String password) {
        int byteLength =
                password.getBytes(StandardCharsets.UTF_8).length;

        if (byteLength > 72) {
            throw new BadRequestException(
                    "Password must not exceed 72 UTF-8 bytes");
        }

        if (password.length() < 12) {
            throw new BadRequestException(
                    "Password must contain at least 12 characters");
        }
    }

    // Generate a cryptographically random recovery key
    private String generateRecoveryKey() {
        byte[] bytes = new byte[32];

        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);
    }

    private ResponseStatusException invalidLogin() {
        return new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid username or password");
    }

    private BadRequestException invalidRecovery() {
        return new BadRequestException(
                "Invalid username or recovery key");
    }

    // Serialize setup operations using a database table lock
    private void repoLock() {
        repo.lockUsersTable();
    }
}
