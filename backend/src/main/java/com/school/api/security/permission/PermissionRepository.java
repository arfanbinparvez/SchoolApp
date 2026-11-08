
package com.school.api.security.permission;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class PermissionRepository {

    private final JdbcClient jdbc;

    public PermissionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Get all permissions
    public List<Permission> findAll() {
        return jdbc.sql("""
                SELECT id, code, description
                FROM permission
                ORDER BY code
                """)
                .query(Permission.class)
                .list();
    }

    // Find permission by ID
    public Optional<Permission> findById(long id) {
        return jdbc.sql("""
                SELECT id, code, description
                FROM permission
                WHERE id = :id
                """)
                .param("id", id)
                .query(Permission.class)
                .optional();
    }

    // Find permission by code
    public Optional<Permission> findByCode(String code) {
        return jdbc.sql("""
                SELECT id, code, description
                FROM permission
                WHERE code = :code
                """)
                .param("code", code)
                .query(Permission.class)
                .optional();
    }
}


