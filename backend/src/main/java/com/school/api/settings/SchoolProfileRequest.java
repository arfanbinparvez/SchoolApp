package com.school.api.settings;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SchoolProfileRequest(
        @NotBlank @Size(max = 150) String schoolName,
        @Size(max = 50) String schoolCode,
        String address,
        @Size(max = 30) String phone,
        @Size(max = 120) String email,
        @Size(max = 500) String backupDirectory,
        @Size(max = 5) String autoBackupTime
) {}
