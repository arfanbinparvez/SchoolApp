package com.school.api.backup;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class BackupController {

    private final BackupService service;

    public BackupController(BackupService service) {
        this.service = service;
    }

    @PostMapping("/backup")
    @PreAuthorize("hasAuthority('PERM_BACKUP_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public BackupResponse createBackup() {
        return service.createBackup();
    }

    @PostMapping(path = "/restore")
    @PreAuthorize("hasAuthority('PERM_BACKUP_MANAGE')")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public BackupRestoreResponse restore(@jakarta.validation.Valid @org.springframework.web.bind.annotation.RequestBody BackupRestoreRequest request) {
        return service.restoreBackup(request);
    }
}
