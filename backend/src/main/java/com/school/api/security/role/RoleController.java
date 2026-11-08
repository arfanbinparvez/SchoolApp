
package com.school.api.security.role;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/roles")
public class RoleController {

    private final RoleService service;

    public RoleController(RoleService service) {
        this.service = service;
    }

    // Get all roles
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_ROLE_VIEW')")
    public List<RoleResponse> list() {
        return service.findAll();
    }

    // Get role with permissions
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROLE_VIEW')")
    public RoleDetailResponse getById(@PathVariable long id) {
        return service.findById(id);
    }

    // Create a custom role
    @PostMapping
    @PreAuthorize("hasAuthority('PERM_ROLE_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public RoleResponse create(
            @Valid @RequestBody RoleRequest request) {

        return service.create(request);
    }

    // Rename a role
    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROLE_MANAGE')")
    public RoleResponse update(
            @PathVariable long id,
            @Valid @RequestBody RoleRequest request) {

        return service.update(id, request);
    }

    // Replace role permissions
    @PutMapping("/{id}/permissions")
    @PreAuthorize("hasAuthority('PERM_ROLE_MANAGE')")
    public RoleDetailResponse updatePermissions(
            @PathVariable long id,
            @Valid @RequestBody RolePermissionRequest request) {

        return service.updatePermissions(id, request);
    }

    // Delete a custom role
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROLE_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }
}


