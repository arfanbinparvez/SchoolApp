package com.school.api.backup;

public record BackupRestoreResponse(
        boolean success,
        String backupFile,
        String status,
        String message,
        String targetDatabase
) {}
