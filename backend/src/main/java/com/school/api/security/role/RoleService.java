
package com.school.api.security.role;

import com.school.api.common.BadRequestException;
import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import com.school.api.security.permission.Permission;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class RoleService {

    private static final String Admin = "Admin";

    private final RoleRepository repo;
    private final AuditService auditService;

    public RoleService(RoleRepository repo, AuditService auditService) {
        this.repo = repo;
        this.auditService = auditService;
    }

    // Get all roles
    @Transactional(readOnly = true)
    public List<RoleResponse> findAll() {
        return repo.findAll();
    }

    // Get role with its permissions
    @Transactional(readOnly = true)
    public RoleDetailResponse findById(long id) {
        RoleResponse role = getRole(id);

        List<Permission> permissions = repo.findPermissions(id);

        return new RoleDetailResponse(
                role.id(),
                role.name(),
                permissions
        );
    }

    // Create a custom role
    @Transactional
    public RoleResponse create(RoleRequest request) {
        String name = request.name().trim();

        if (name.equalsIgnoreCase(Admin)) {
            throw new BadRequestException(
                    "Admin is a reserved role name");
        }

        long id = repo.insert(name);
        auditService.record(
                "INSERT",
                "role",
                id,
                null,
                "{\"name\":\"" + jsonString(name) + "\"}"
        );

        return getRole(id);
    }

    // Rename a role
    @Transactional
    public RoleResponse update(long id, RoleRequest request) {
        RoleResponse role = getRole(id);

        protectSuperAdmin(role);

        String name = request.name().trim();

        if (name.equalsIgnoreCase(Admin)) {
            throw new BadRequestException(
                    "Admin is a reserved role name");
        }

        repo.updateName(id, name);
        auditService.record(
                "UPDATE",
                "role",
                id,
                "{\"name\":\"" + jsonString(role.name()) + "\"}",
                "{\"name\":\"" + jsonString(name) + "\"}"
        );

        return getRole(id);
    }

    // Replace permissions assigned to a role
    @Transactional
    public RoleDetailResponse updatePermissions(
            long id,
            RolePermissionRequest request) {

        RoleResponse role = getRole(id);

        protectSuperAdmin(role);

        List<Long> permissionIds = request.permissionIds();

        Set<Long> uniqueIds = new LinkedHashSet<>(permissionIds);

        if (uniqueIds.size() != permissionIds.size()) {
            throw new BadRequestException(
                    "Duplicate permission IDs are not allowed");
        }

        if (repo.countExistingPermissions(
                permissionIds) != permissionIds.size()) {

            throw new BadRequestException(
                    "One or more permission IDs do not exist");
        }

        // Remove previous permissions
        repo.deletePermissions(id);

        // Insert the new permissions
        for (Long permissionId : permissionIds) {
            repo.insertPermission(id, permissionId);
        }

        auditService.record(
                "UPDATE",
                "role_permission",
                id,
                null,
                "{\"permission_ids\":" + permissionIds.toString() + "}"
        );

        return findById(id);
    }

    // Delete a custom role
    @Transactional
    public void delete(long id) {
        RoleResponse role = getRole(id);

        protectSuperAdmin(role);

        if (repo.hasAssignedUsers(id)) {
            throw new ConflictException(
                    "This role is assigned to users and cannot be deleted");
        }

        // Remove role-permission mappings first
        repo.deletePermissions(id);

        repo.delete(id);

        auditService.record(
                "DELETE",
                "role",
                id,
                "{\"name\":\"" + jsonString(role.name()) + "\"}",
                null
        );
    }

    // Retrieve role or throw an exception
    private RoleResponse getRole(long id) {
        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException("Role not found"));
    }

    // Protect the built-in Super Admin role
    private void protectSuperAdmin(RoleResponse role) {
        if (role.name().equalsIgnoreCase(Admin)) {
            throw new ConflictException(
                    "Admin is a protected system role");
        }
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


