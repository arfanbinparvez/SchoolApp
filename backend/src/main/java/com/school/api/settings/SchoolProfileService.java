package com.school.api.settings;

import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import org.springframework.stereotype.Service;

@Service
public class SchoolProfileService {

    private final SchoolProfileRepository repository;
    private final AuditService auditService;

    public SchoolProfileService(
            SchoolProfileRepository repository,
            AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    public SchoolProfile get() {
        return repository.findFirst().orElseGet(SchoolProfileService::emptyProfile);
    }

    public SchoolProfile save(SchoolProfileRequest request) {
        SchoolProfile existing = repository.findFirst().orElse(null);

        long id;
        String action;
        String oldValues = null;

        if (existing == null) {
            id = repository.insert(request);
            action = "INSERT";
        } else {
            id = existing.id();
            if (repository.update(id, request) == 0) {
                throw new NotFoundException("School profile not found");
            }
            action = "UPDATE";
            oldValues = toJson(existing);
        }

        auditService.record(action, "school_profile", id, oldValues, toJson(request));

        return repository.findFirst()
                .orElseThrow(() -> new NotFoundException("School profile not found"));
    }

    private static SchoolProfile emptyProfile() {
        return new SchoolProfile(null, "", "", "", "", "", "", "02:30", null);
    }

    private static String toJson(SchoolProfile profile) {
        return "{\"school_name\":\"" + escape(profile.schoolName())
                + "\",\"school_code\":\"" + escape(profile.schoolCode())
                + "\",\"address\":\"" + escape(profile.address())
                + "\",\"phone\":\"" + escape(profile.phone())
                + "\",\"email\":\"" + escape(profile.email())
                + "\",\"backup_directory\":\"" + escape(profile.backupDirectory())
                + "\",\"auto_backup_time\":\"" + escape(profile.autoBackupTime()) + "\"}";
    }

    private static String toJson(SchoolProfileRequest request) {
        return "{\"school_name\":\"" + escape(request.schoolName())
                + "\",\"school_code\":\"" + escape(request.schoolCode())
                + "\",\"address\":\"" + escape(request.address())
                + "\",\"phone\":\"" + escape(request.phone())
                + "\",\"email\":\"" + escape(request.email())
                + "\",\"backup_directory\":\"" + escape(request.backupDirectory())
                + "\",\"auto_backup_time\":\"" + escape(request.autoBackupTime()) + "\"}";
    }

    private static String escape(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder result = new StringBuilder();
        for (char ch : value.toCharArray()) {
            switch (ch) {
                case '\\' -> result.append("\\\\");
                case '"' -> result.append("\\\"");
                case '\n' -> result.append("\\n");
                case '\r' -> result.append("\\r");
                case '\t' -> result.append("\\t");
                default -> result.append(ch);
            }
        }
        return result.toString();
    }
}
