
package com.school.api.security.permission;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/permissions")
public class PermissionController {

    private final PermissionService service;

    public PermissionController(PermissionService service) {
        this.service = service;
    }

    // Get all permissions
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_ROLE_VIEW')")
    public List<Permission> list() {
        return service.findAll();
    }

    // Get permission by ID
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROLE_VIEW')")
    public Permission getById(@PathVariable long id) {
        return service.findById(id);
    }

    // Get permission by code
    @GetMapping("/code/{code}")
    @PreAuthorize("hasAuthority('PERM_ROLE_VIEW')")
    public Permission getByCode(@PathVariable String code) {
        return service.findByCode(code);
    }
}


