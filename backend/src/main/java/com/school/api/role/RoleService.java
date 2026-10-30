
package com.school.api.role;

import com.school.api.common.BadRequestException;
import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;
import com.school.api.permission.Permission;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class RoleService {

    private static final String SUPER_ADMIN = "SUPER_ADMIN";

    private final RoleRepository repo;

    public RoleService(RoleRepository repo) {
        this.repo = repo;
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

        if (name.equalsIgnoreCase(SUPER_ADMIN)) {
            throw new BadRequestException(
                    "SUPER_ADMIN is a reserved role name");
        }

        long id = repo.insert(name);

        return getRole(id);
    }

    // Rename a role
    @Transactional
    public RoleResponse update(long id, RoleRequest request) {
        RoleResponse role = getRole(id);

        protectSuperAdmin(role);

        String name = request.name().trim();

        if (name.equalsIgnoreCase(SUPER_ADMIN)) {
            throw new BadRequestException(
                    "SUPER_ADMIN is a reserved role name");
        }

        repo.updateName(id, name);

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
    }

    // Retrieve role or throw an exception
    private RoleResponse getRole(long id) {
        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException("Role not found"));
    }

    // Protect the built-in Super Admin role
    private void protectSuperAdmin(RoleResponse role) {
        if (role.name().equalsIgnoreCase(SUPER_ADMIN)) {
            throw new ConflictException(
                    "SUPER_ADMIN is a protected system role");
        }
    }
}
