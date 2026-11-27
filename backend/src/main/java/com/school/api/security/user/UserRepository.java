package com.school.api.security.user;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class UserRepository {

    private final JdbcClient jdbc;

    public UserRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<UserResponse> findAll() {
        return jdbc.sql("""
                SELECT u.id,
                       u.username,
                       u.full_name AS "fullName",
                       u.role_id AS "roleId",
                       r.name AS "roleName",
                       u.is_active AS "active"
                FROM app_user u
                JOIN role r ON r.id = u.role_id
                ORDER BY u.username
                """)
                .query(UserResponse.class)
                .list();
    }

    public Optional<UserResponse> findById(long id) {
        return jdbc.sql("""
                SELECT u.id,
                       u.username,
                       u.full_name AS "fullName",
                       u.role_id AS "roleId",
                       r.name AS "roleName",
                       u.is_active AS "active"
                FROM app_user u
                JOIN role r ON r.id = u.role_id
                WHERE u.id = :id
                """)
                .param("id", id)
                .query(UserResponse.class)
                .optional();
    }

    public Optional<UserResponse> findByUsername(String username) {
        return jdbc.sql("""
                SELECT u.id,
                       u.username,
                       u.full_name AS "fullName",
                       u.role_id AS "roleId",
                       r.name AS "roleName",
                       u.is_active AS "active"
                FROM app_user u
                JOIN role r ON r.id = u.role_id
                WHERE u.username = :username
                """)
                .param("username", username)
                .query(UserResponse.class)
                .optional();
    }

    public long insertUser(
            long roleId,
            String username,
            String passwordHash,
            String fullName,
            boolean active) {

        return jdbc.sql("""
                INSERT INTO app_user (
                    role_id,
                    username,
                    password_hash,
                    full_name,
                    is_active
                )
                VALUES (
                    :roleId,
                    :username,
                    :passwordHash,
                    :fullName,
                    :active
                )
                RETURNING id
                """)
                .param("roleId", roleId)
                .param("username", username)
                .param("passwordHash", passwordHash)
                .param("fullName", fullName)
                .param("active", active)
                .query(Long.class)
                .single();
    }

    public void insertAccountSecurity(long userId) {
        jdbc.sql("""
                INSERT INTO account_security (user_id)
                VALUES (:userId)
                """)
                .param("userId", userId)
                .update();
    }

    public void insertRecovery(long userId, String recoveryKeyHash) {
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

    public int updateUser(long id, long roleId, String fullName, boolean active) {
        return jdbc.sql("""
                UPDATE app_user
                SET role_id = :roleId,
                    full_name = :fullName,
                    is_active = :active
                WHERE id = :id
                """)
                .param("roleId", roleId)
                .param("fullName", fullName)
                .param("active", active)
                .param("id", id)
                .update();
    }

    public int updatePassword(long id, String passwordHash) {
        return jdbc.sql("""
                UPDATE app_user
                SET password_hash = :passwordHash
                WHERE id = :id
                """)
                .param("passwordHash", passwordHash)
                .param("id", id)
                .update();
    }

    public int deleteUser(long id) {
        return jdbc.sql("""
                DELETE FROM app_user
                WHERE id = :id
                """)
                .param("id", id)
                .update();
    }
}
