package com.school.api.backup;

import com.school.api.common.NotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Stream;

@Service
public class BackupService {

    private final BackupRepository repository;

    public BackupService() {
        this(null);
    }

    public BackupService(BackupRepository repository) {
        this.repository = repository;
    }

    public BackupResponse createBackup() {
        String jdbcUrl = requiredEnv("DB_URL");

        DatabaseConnectionInfo db = parseJdbcUrl(jdbcUrl);
        String username = requiredEnv("DB_USER");
        String password = requiredEnv("DB_PASSWORD");

        Path backupDir = Paths.get(System.getProperty("user.dir"), "backups");
        try {
            Files.createDirectories(backupDir);
        } catch (IOException e) {
            throw new IllegalStateException("Could not create backup directory", e);
        }

        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss"));
        String fileName = db.databaseName() + "_backup_" + timestamp + ".sql";
        Path backupFile = backupDir.resolve(fileName);

        String pgDumpPath = resolvePgDumpPath();
        ProcessBuilder builder = new ProcessBuilder(
                pgDumpPath,
                "-h", db.host(),
                "-p", db.port(),
                "-U", username,
                "-d", db.databaseName(),
                "-f", backupFile.toString()
        );

        builder.environment().put("PGPASSWORD", password);

        try {
            Process process = builder.start();
            int exitCode = process.waitFor();
            if (exitCode != 0) {
                throw new IllegalStateException(
                        "Database backup failed. pg_dump exited with code " + exitCode
                );
            }
        } catch (IOException | InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Database backup could not be created", e);
        }

        if (backupFile.toFile().length() <= 0) {
            throw new IllegalStateException("Database backup file was created empty");
        }

        String checksum = calculateChecksum(backupFile);
        Integer createdBy = getCurrentUserId();

        if (repository != null) {
            repository.insertBackupRecord(
                    fileName,
                    backupFile.toAbsolutePath().toString(),
                    db.databaseName(),
                    checksum,
                    createdBy
            );
        }

        return new BackupResponse(
                fileName,
                backupFile.toAbsolutePath().toString(),
                db.databaseName(),
                LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"))
        );
    }

    public BackupRestoreResponse restoreBackup(BackupRestoreRequest request) {
        Path backupFile = resolveBackupPath(request.backupFile());
        String jdbcUrl = requiredEnv("DB_URL");
        DatabaseConnectionInfo db = parseJdbcUrl(jdbcUrl);

        if (!Files.exists(backupFile) || !Files.isRegularFile(backupFile)) {
            throw new NotFoundException("Backup file not found: " + request.backupFile());
        }

        String lowerName = backupFile.getFileName().toString().toLowerCase(Locale.ROOT);
        if (!lowerName.endsWith(".sql") && !lowerName.endsWith(".dump") && !lowerName.endsWith(".backup")) {
            throw new IllegalArgumentException("Unsupported backup file type for restore: " + backupFile.getFileName());
        }

        if (backupFile.toFile().length() <= 0) {
            throw new IllegalArgumentException("Backup file is empty: " + backupFile.getFileName());
        }

        Long backupId = repository != null
                ? repository.findBackupIdByFileName(backupFile.getFileName().toString()).orElse(null)
                : null;

        String notes = "Backup file validated successfully. Staged restore is prepared without replacing the active database.";
        if (repository != null) {
            repository.insertRestoreRecord(
                    backupId,
                    "VALIDATED",
                    getCurrentUserId(),
                    notes
            );
        }

        return new BackupRestoreResponse(
                true,
                backupFile.toAbsolutePath().toString(),
                "VALIDATED_STAGING_ONLY",
                notes,
                db.databaseName()
        );
    }

    private Path resolveBackupPath(String backupFile) {
        if (backupFile == null || backupFile.isBlank()) {
            throw new IllegalArgumentException("Backup file path is required.");
        }

        Path candidate = Paths.get(backupFile);
        if (candidate.isAbsolute()) {
            return candidate;
        }

        return Paths.get(System.getProperty("user.dir"), "backups", backupFile).normalize();
    }

    private Integer getCurrentUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            return null;
        }

        Object principal = authentication.getPrincipal();
        if (principal instanceof com.school.api.security.auth.AuthPrincipal authPrincipal) {
            return Math.toIntExact(authPrincipal.id());
        }

        return null;
    }

    private String calculateChecksum(Path file) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] fileBytes = Files.readAllBytes(file);
            byte[] hashed = digest.digest(fileBytes);
            StringBuilder builder = new StringBuilder();
            for (byte value : hashed) {
                builder.append(String.format("%02x", value));
            }
            return builder.toString();
        } catch (IOException | NoSuchAlgorithmException e) {
            throw new IllegalStateException("Could not calculate backup checksum", e);
        }
    }

    private String requiredEnv(String key) {
        String value = System.getenv(key);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(
                    "Missing required environment variable: " + key + ". Set it before starting the app."
            );
        }
        return value;
    }

    private String resolvePgDumpPath() {
        return Stream.of(
                        System.getenv("PG_DUMP"),
                        System.getProperty("pg.dump"),
                        "C:\\Program Files\\PostgreSQL\\18\\bin\\pg_dump.exe",
                        "pg_dump"
                )
                .filter(value -> value != null && !value.isBlank())
                .findFirst()
                .orElse("pg_dump");
    }

    private DatabaseConnectionInfo parseJdbcUrl(String jdbcUrl) {
        String trimmed = jdbcUrl.replace("jdbc:postgresql://", "");
        int slashIndex = trimmed.indexOf('/');
        if (slashIndex < 0) {
            throw new IllegalStateException("Invalid JDBC URL: " + jdbcUrl);
        }

        String hostPort = trimmed.substring(0, slashIndex);
        String databaseName = trimmed.substring(slashIndex + 1);

        String host = "127.0.0.1";
        String port = "5432";
        if (hostPort.contains(":")) {
            String[] parts = hostPort.split(":", 2);
            host = parts[0];
            port = parts[1];
        } else {
            host = hostPort;
        }

        return new DatabaseConnectionInfo(host, port, databaseName);
    }

    private record DatabaseConnectionInfo(String host, String port, String databaseName) {}
}
