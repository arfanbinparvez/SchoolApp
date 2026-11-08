package com.school.api.backup;

public record BackupResponse(
        String fileName,
        String filePath,
        String databaseName,
        String createdAt
) {}
