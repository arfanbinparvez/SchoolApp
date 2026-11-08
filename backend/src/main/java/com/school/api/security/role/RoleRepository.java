
package com.school.api.security.role;

import com.school.api.security.permission.Permission;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class RoleRepository {

    private final JdbcClient jdbc;

    public RoleRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Get all roles
    public List<RoleResponse> findAll() {
        return jdbc.sql("""
                SELECT id, name
                FROM role
                ORDER BY name
                """)
                .query(RoleResponse.class)
                .list();
    }

    // Find role by ID
    public Optional<RoleResponse> findById(long id) {
        return jdbc.sql("""
                SELECT id, name
                FROM role
                WHERE id = :id
                """)
                .param("id", id)
                .query(RoleResponse.class)
                .optional();
    }

    // Find role by name
    public Optional<RoleResponse> findByName(String name) {
        return jdbc.sql("""
                SELECT id, name
                FROM role
                WHERE name = :name
                """)
                .param("name", name)
                .query(RoleResponse.class)
                .optional();
    }

    // Get permissions assigned to a role
    public List<Permission> findPermissions(long roleId) {
        return jdbc.sql("""
                SELECT p.id, p.code, p.description
                FROM permission p
                JOIN role_permission rp
                    ON rp.permission_id = p.id
                WHERE rp.role_id = :roleId
                ORDER BY p.code
                """)
                .param("roleId", roleId)
                .query(Permission.class)
                .list();
    }

    // Create a role
    public long insert(String name) {
        return jdbc.sql("""
                INSERT INTO role (name)
                VALUES (:name)
                RETURNING id
                """)
                .param("name", name)
                .query(Long.class)
                .single();
    }

    // Update role name
    public int updateName(long id, String name) {
        return jdbc.sql("""
                UPDATE role
                SET name = :name
                WHERE id = :id
                """)
                .param("name", name)
                .param("id", id)
                .update();
    }

    // Check whether a role is assigned to users
    public boolean hasAssignedUsers(long roleId) {
        return jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1
                    FROM app_user
                    WHERE role_id = :roleId
                )
                """)
                .param("roleId", roleId)
                .query(Boolean.class)
                .single();
    }

    // Check whether all requested permissions exist
    public long countExistingPermissions(List<Long> permissionIds) {
        if (permissionIds.isEmpty()) {
            return 0;
        }

        return jdbc.sql("""
                SELECT COUNT(*)
                FROM permission
                WHERE id IN (:permissionIds)
                """)
                .param("permissionIds", permissionIds)
                .query(Long.class)
                .single();
    }

    // Remove existing role permissions
    public void deletePermissions(long roleId) {
        jdbc.sql("""
                DELETE FROM role_permission
                WHERE role_id = :roleId
                """)
                .param("roleId", roleId)
                .update();
    }

    // Assign one permission to a role
    public void insertPermission(long roleId, long permissionId) {
        jdbc.sql("""
                INSERT INTO role_permission (role_id, permission_id)
                VALUES (:roleId, :permissionId)
                """)
                .param("roleId", roleId)
                .param("permissionId", permissionId)
                .update();
    }

    // Delete a role
    public int delete(long id) {
        return jdbc.sql("""
                DELETE FROM role
                WHERE id = :id
                """)
                .param("id", id)
                .update();
    }
}


