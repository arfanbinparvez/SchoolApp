package com.school.api.backup;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.Optional;

@Repository
public class BackupRepository {

    private final JdbcClient jdbc;

    public BackupRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Long> findBackupIdByFileName(String fileName) {
        return jdbc.sql("""
                SELECT id
                FROM backup_record
                WHERE file_name = :fileName
                ORDER BY created_at DESC
                LIMIT 1
                """)
                .param("fileName", fileName)
                .query(Long.class)
                .optional();
    }

    public Optional<OffsetDateTime> findLatestBackupCreatedAt() {
        return jdbc.sql("""
                SELECT created_at
                FROM backup_record
                ORDER BY created_at DESC
                LIMIT 1
                """)
                .query(OffsetDateTime.class)
                .optional();
    }

    public long insertBackupRecord(
            String fileName,
            String filePath,
            String databaseName,
            String checksum,
            Integer createdBy) {

        return jdbc.sql("""
                INSERT INTO backup_record (
                    file_name,
                    file_path,
                    database_name,
                    checksum,
                    created_by,
                    status
                )
                VALUES (
                    :fileName,
                    :filePath,
                    :databaseName,
                    :checksum,
                    :createdBy,
                    'COMPLETED'
                )
                RETURNING id
                """)
                .param("fileName", fileName)
                .param("filePath", filePath)
                .param("databaseName", databaseName)
                .param("checksum", checksum)
                .param("createdBy", createdBy)
                .query(Long.class)
                .single();
    }

    public long insertRestoreRecord(
            Long backupId,
            String status,
            Integer restoredBy,
            String notes) {

        return jdbc.sql("""
                INSERT INTO restore_record (
                    backup_id,
                    status,
                    restored_by,
                    notes
                )
                VALUES (
                    :backupId,
                    :status,
                    :restoredBy,
                    :notes
                )
                RETURNING id
                """)
                .param("backupId", backupId)
                .param("status", status)
                .param("restoredBy", restoredBy)
                .param("notes", notes)
                .query(Long.class)
                .single();
    }
}
