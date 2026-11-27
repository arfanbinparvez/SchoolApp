package com.school.api.backup;

import com.school.api.settings.NativePickerService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class BackupController {

    private final BackupService service;
    private final NativePickerService nativePicker;

    public BackupController(BackupService service, NativePickerService nativePicker) {
        this.service = service;
        this.nativePicker = nativePicker;
    }

    @PostMapping("/backup")
    @PreAuthorize("hasAuthority('PERM_BACKUP_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public BackupResponse createBackup(@Valid @RequestBody(required = false) CreateBackupRequest request) {
        return service.createBackup(request == null ? null : request.passphrase());
    }

    @PostMapping(path = "/restore")
    @PreAuthorize("hasAuthority('PERM_BACKUP_MANAGE')")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public BackupRestoreResponse restore(@jakarta.validation.Valid @org.springframework.web.bind.annotation.RequestBody BackupRestoreRequest request) {
        return service.restoreBackup(request);
    }

    @GetMapping("/backup/latest")
    @PreAuthorize("hasAuthority('PERM_BACKUP_MANAGE')")
    public LatestBackup latestBackup() {
        return new LatestBackup(
                service.latestBackupCreatedAt()
                        .map(java.time.OffsetDateTime::toString)
                        .orElse(null)
        );
    }

    @PostMapping("/pick-file")
    @PreAuthorize("hasAuthority('PERM_BACKUP_MANAGE')")
    public PickedPath pickFile() {
        return new PickedPath(nativePicker.pickFile());
    }

    public record PickedPath(String path) {}

    public record LatestBackup(String createdAt) {}
}
