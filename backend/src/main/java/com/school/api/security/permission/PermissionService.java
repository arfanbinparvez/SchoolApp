
package com.school.api.security.permission;

import com.school.api.common.NotFoundException;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class PermissionService {

    private final PermissionRepository repo;

    public PermissionService(PermissionRepository repo) {
        this.repo = repo;
    }

    // Get all permissions
    @Transactional(readOnly = true)
    public List<Permission> findAll() {
        return repo.findAll();
    }

    // Get permission by ID
    @Transactional(readOnly = true)
    public Permission findById(long id) {
        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException("Permission not found"));
    }

    // Get permission by code
    @Transactional(readOnly = true)
    public Permission findByCode(String code) {
        return repo.findByCode(code)
                .orElseThrow(() ->
                        new NotFoundException("Permission not found"));
    }
}


