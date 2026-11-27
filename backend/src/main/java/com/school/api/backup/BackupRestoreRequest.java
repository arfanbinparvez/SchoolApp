package com.school.api.backup;

import jakarta.validation.constraints.NotBlank;

public record BackupRestoreRequest(
        @NotBlank String backupFile,
        String passphrase,
        boolean confirm
) {}
