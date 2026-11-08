
package com.school.api.security.audit;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/audit")
@PreAuthorize("hasAuthority('PERM_AUDIT_VIEW')")
public class AuditController {

    private final AuditService service;

    public AuditController(AuditService service) {
        this.service = service;
    }

    // List audit entries with optional filters
    @GetMapping
    public List<AuditResponse> findAll(
            @ModelAttribute AuditRequest request) {

        return service.findAll(request);
    }

    // Get one audit entry
    @GetMapping("/{id}")
    public ResponseEntity<AuditResponse> findById(
            @PathVariable long id) {

        return ResponseEntity.of(service.findById(id));
    }

    // Get history of one database record
    @GetMapping("/record")
    public List<AuditResponse> findByRecord(
            @RequestParam String tableName,
            @RequestParam long rowId) {

        return service.findByTableAndRow(
                tableName,
                rowId
        );
    }
}


