
package com.school.api.auth;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class AuthRepository {

    private final JdbcClient jdbc;

    public AuthRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Count application users
    public long countUsers() {
        return jdbc.sql("""
                SELECT COUNT(*)
                FROM app_user
                """)
                .query(Long.class)
                .single();
    }

    // Find the built-in Super Admin role
    public Optional<Long> findSuperAdminRoleId() {
        return jdbc.sql("""
                SELECT id
                FROM role
                WHERE name = 'SUPER_ADMIN'
                """)
                .query(Long.class)
                .optional();
    }

    // Create application user
    public long insertUser(
            long roleId,
            String username,
            String passwordHash,
            String fullName) {

        return jdbc.sql("""
                INSERT INTO app_user (
                    role_id,
                    username,
                    password_hash,
                    full_name
                )
                VALUES (
                    :roleId,
                    :username,
                    :passwordHash,
                    :fullName
                )
                RETURNING id
                """)
                .param("roleId", roleId)
                .param("username", username)
                .param("passwordHash", passwordHash)
                .param("fullName", fullName)
                .query(Long.class)
                .single();
    }

    // Create login security record
    public void insertAccountSecurity(long userId) {
        jdbc.sql("""
                INSERT INTO account_security (user_id)
                VALUES (:userId)
                """)
                .param("userId", userId)
                .update();
    }

    // Create recovery record
    public void insertRecovery(
            long userId,
            String recoveryKeyHash) {

        jdbc.sql("""
                INSERT INTO account_recovery (
                    user_id,
                    recovery_key_hash
                )
                VALUES (
                    :userId,
                    :recoveryKeyHash
                )
                """)
                .param("userId", userId)
                .param("recoveryKeyHash", recoveryKeyHash)
                .update();
    }

    // Find application user by username
    public Optional<Account> findByUsername(String username) {
        return jdbc.sql("""
            SELECT
                u.id,
                u.role_id AS "roleId",
                u.username,
                u.password_hash AS "passwordHash",
                u.full_name AS "fullName",
                u.is_active AS "isActive",
                r.name AS "roleName"
                FROM app_user u
                JOIN role r ON r.id = u.role_id
                WHERE u.username = :username
                """)
                .param("username", username)
                .query(Account.class)
                .optional();
    }

    // Get permission codes for a role
    public List<String> findPermissionCodes(long roleId) {
        return jdbc.sql("""
                SELECT p.code
                FROM permission p
                JOIN role_permission rp
                    ON rp.permission_id = p.id
                WHERE rp.role_id = :roleId
                ORDER BY p.code
                """)
                .param("roleId", roleId)
                .query(String.class)
                .list();
    }

    // Check whether login is currently locked
    public boolean isLoginLocked(long userId) {
        return jdbc.sql("""
                SELECT COALESCE(
                    locked_until > now(),
                    false
                )
                FROM account_security
                WHERE user_id = :userId
                """)
                .param("userId", userId)
                .query(Boolean.class)
                .single();
    }

    // Record failed login and apply lockout
    public boolean recordFailedLogin(long userId) {
        return jdbc.sql("""
                UPDATE account_security
                SET
                    failed_login_attempts = failed_login_attempts + 1,
                    locked_until = CASE
                        WHEN failed_login_attempts + 1 >= 5
                        THEN now() + INTERVAL '15 minutes'
                        ELSE locked_until
                    END,
                    updated_at = now()
                WHERE user_id = :userId
                RETURNING COALESCE(
                    locked_until > now(),
                    false
                )
                """)
                .param("userId", userId)
                .query(Boolean.class)
                .single();
    }

    // Prevent two first-run setup requests from creating two administrators
    public void lockUsersTable() {
    jdbc.sql("""
            LOCK TABLE app_user IN EXCLUSIVE MODE
            """)
            .update();
    }

    // Reset login failure counter
    public void resetLoginAttempts(long userId) {
        jdbc.sql("""
                UPDATE account_security
                SET
                    failed_login_attempts = 0,
                    locked_until = NULL,
                    updated_at = now()
                WHERE user_id = :userId
                """)
                .param("userId", userId)
                .update();
    }

    // Get recovery key hash
    public Optional<String> findRecoveryHash(long userId) {
        return jdbc.sql("""
                SELECT recovery_key_hash
                FROM account_recovery
                WHERE user_id = :userId
                """)
                .param("userId", userId)
                .query(String.class)
                .optional();
    }

    // Check whether recovery is locked
    public boolean isRecoveryLocked(long userId) {
        return jdbc.sql("""
                SELECT COALESCE(
                    locked_until > now(),
                    false
                )
                FROM account_recovery
                WHERE user_id = :userId
                """)
                .param("userId", userId)
                .query(Boolean.class)
                .single();
    }

    // Record failed recovery attempt
    public boolean recordFailedRecovery(long userId) {
        return jdbc.sql("""
                UPDATE account_recovery
                SET
                    failed_attempts = failed_attempts + 1,
                    locked_until = CASE
                        WHEN failed_attempts + 1 >= 5
                        THEN now() + INTERVAL '15 minutes'
                        ELSE locked_until
                    END,
                    updated_at = now()
                WHERE user_id = :userId
                RETURNING COALESCE(
                    locked_until > now(),
                    false
                )
                """)
                .param("userId", userId)
                .query(Boolean.class)
                .single();
    }

    // Change password
    public void updatePassword(
            long userId,
            String passwordHash) {

        jdbc.sql("""
                UPDATE app_user
                SET password_hash = :passwordHash
                WHERE id = :userId
                """)
                .param("passwordHash", passwordHash)
                .param("userId", userId)
                .update();
    }

    // Rotate recovery key
    public void rotateRecoveryKey(
            long userId,
            String recoveryKeyHash) {

        jdbc.sql("""
                UPDATE account_recovery
                SET
                    recovery_key_hash = :recoveryKeyHash,
                    failed_attempts = 0,
                    locked_until = NULL,
                    updated_at = now()
                WHERE user_id = :userId
                """)
                .param("recoveryKeyHash", recoveryKeyHash)
                .param("userId", userId)
                .update();
    }

    // Account information used by authentication
    public record Account(
            long id,
            long roleId,
            String username,
            String passwordHash,
            String fullName,
            boolean isActive,
            String roleName
    ) {}
}
