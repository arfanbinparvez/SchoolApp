package com.school.api.settings;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.Optional;

@Repository
public class SchoolProfileRepository {

    private final JdbcClient jdbc;

    public SchoolProfileRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<SchoolProfile> findFirst() {
        return jdbc.sql("""
                SELECT id, school_name, school_code, address, phone, email,
                       backup_directory, auto_backup_time, updated_at
                FROM school_profile
                ORDER BY id
                LIMIT 1
                """)
                .query((rs, rowNum) -> new SchoolProfile(
                        rs.getLong("id"),
                        rs.getString("school_name"),
                        rs.getString("school_code"),
                        rs.getString("address"),
                        rs.getString("phone"),
                        rs.getString("email"),
                        rs.getString("backup_directory"),
                        rs.getString("auto_backup_time"),
                        rs.getObject("updated_at", OffsetDateTime.class)
                ))
                .optional();
    }

    public Optional<String> findBackupDirectory() {
        return jdbc.sql("""
                SELECT backup_directory
                FROM school_profile
                WHERE backup_directory IS NOT NULL
                  AND btrim(backup_directory) <> ''
                ORDER BY id
                LIMIT 1
                """)
                .query(String.class)
                .optional();
    }

    public Optional<String> findAutoBackupTime() {
        return jdbc.sql("""
                SELECT auto_backup_time
                FROM school_profile
                WHERE auto_backup_time IS NOT NULL
                  AND auto_backup_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                ORDER BY id
                LIMIT 1
                """)
                .query(String.class)
                .optional();
    }

    public long insert(SchoolProfileRequest request) {
        return jdbc.sql("""
                INSERT INTO school_profile (
                    school_name, school_code, address, phone, email,
                    backup_directory, auto_backup_time, updated_at
                )
                VALUES (
                    :schoolName, :schoolCode, :address, :phone, :email,
                    :backupDirectory, :autoBackupTime, now()
                )
                RETURNING id
                """)
                .params(requestParams(request))
                .query(Long.class)
                .single();
    }

    public int update(long id, SchoolProfileRequest request) {
        return jdbc.sql("""
                UPDATE school_profile
                SET school_name = :schoolName,
                    school_code = :schoolCode,
                    address = :address,
                    phone = :phone,
                    email = :email,
                    backup_directory = :backupDirectory,
                    auto_backup_time = :autoBackupTime,
                    updated_at = now()
                WHERE id = :id
                """)
                .params(requestParams(request))
                .param("id", id)
                .update();
    }

    private java.util.Map<String, Object> requestParams(SchoolProfileRequest request) {
        java.util.Map<String, Object> params = new java.util.HashMap<>();
        params.put("schoolName", blankToNull(request.schoolName()));
        params.put("schoolCode", blankToNull(request.schoolCode()));
        params.put("address", blankToNull(request.address()));
        params.put("phone", blankToNull(request.phone()));
        params.put("email", blankToNull(request.email()));
        params.put("backupDirectory", blankToNull(request.backupDirectory()));
        params.put("autoBackupTime", blankToNull(request.autoBackupTime()));
        return params;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
