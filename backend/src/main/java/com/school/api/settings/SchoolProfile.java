package com.school.api.settings;

import java.time.OffsetDateTime;

public record SchoolProfile(
        Long id,
        String schoolName,
        String schoolCode,
        String address,
        String phone,
        String email,
        String backupDirectory,
        String autoBackupTime,
        OffsetDateTime updatedAt
) {}
