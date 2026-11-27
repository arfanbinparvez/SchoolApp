package com.school.api.backup;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import com.school.api.settings.SchoolProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import javax.crypto.AEADBadTagException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.GeneralSecurityException;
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
    private final SchoolProfileRepository profileRepository;

    public BackupService() {
        this(null, null);
    }

    public BackupService(BackupRepository repository) {
        this(repository, null);
    }

    @Autowired
    public BackupService(BackupRepository repository, SchoolProfileRepository profileRepository) {
        this.repository = repository;
        this.profileRepository = profileRepository;
    }

    public BackupResponse createBackup(String passphrase) {
        String jdbcUrl = requiredEnv("DB_URL");

        DatabaseConnectionInfo db = parseJdbcUrl(jdbcUrl);
        String username = requiredEnv("DB_USER");
        String password = requiredEnv("DB_PASSWORD");

        Path backupDir = resolveBackupDirectory();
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

        boolean encrypted = false;
        if (passphrase != null && !passphrase.isBlank()) {
            Path plainFile = backupDir.resolve(fileName + ".plain.tmp");
            try {
                Files.move(backupFile, plainFile, StandardCopyOption.REPLACE_EXISTING);
                BackupCipher.encrypt(plainFile, backupFile, passphrase);
                Files.delete(plainFile);
                encrypted = true;
            } catch (GeneralSecurityException | IOException e) {
                throw new IllegalStateException("Could not encrypt the backup file", e);
            }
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
                LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")) + (encrypted ? " (encrypted)" : "")
        );
    }

    public java.util.Optional<java.time.OffsetDateTime> latestBackupCreatedAt() {
        if (repository == null) {
            return java.util.Optional.empty();
        }
        return repository.findLatestBackupCreatedAt();
    }

    public BackupRestoreResponse restoreBackup(BackupRestoreRequest request) {
        if (!request.confirm()) {
            throw new BadRequestException("Restore requires explicit confirmation.");
        }

        Path backupFile = resolveBackupPath(request.backupFile());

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

        boolean encrypted;
        try {
            encrypted = BackupCipher.isEncrypted(backupFile);
        } catch (IOException e) {
            throw new IllegalStateException("Could not inspect backup file", e);
        }

        Path restoreSource = backupFile;
        Path decryptedTemp = null;
        if (encrypted) {
            if (request.passphrase() == null || request.passphrase().isBlank()) {
                throw new BadRequestException("This backup is encrypted; the passphrase is required.");
            }
            try {
                decryptedTemp = Files.createTempFile("schoolapp-restore-", ".sql");
                BackupCipher.decrypt(backupFile, decryptedTemp, request.passphrase());
                restoreSource = decryptedTemp;
            } catch (AEADBadTagException e) {
                throw new BadRequestException("Wrong passphrase or corrupted backup file.");
            } catch (GeneralSecurityException | IOException e) {
                throw new IllegalStateException("Could not decrypt the backup file", e);
            }
        }

        String jdbcUrl = requiredEnv("DB_URL");
        DatabaseConnectionInfo db = parseJdbcUrl(jdbcUrl);

        Long backupId = repository != null
                ? repository.findBackupIdByFileName(backupFile.getFileName().toString()).orElse(null)
                : null;

        try {
            runRestore(restoreSource, lowerName, db);
        } catch (RuntimeException e) {
            if (repository != null) {
                repository.insertRestoreRecord(backupId, "FAILED", getCurrentUserId(), e.getMessage());
            }
            throw e;
        } finally {
            if (decryptedTemp != null) {
                try {
                    Files.deleteIfExists(decryptedTemp);
                } catch (IOException ignored) {
                }
            }
        }

        String notes = "Backup restored successfully" + (encrypted ? " (decrypted first)" : "");
        if (repository != null) {
            repository.insertRestoreRecord(backupId, "COMPLETED", getCurrentUserId(), notes);
        }

        return new BackupRestoreResponse(
                true,
                backupFile.toAbsolutePath().toString(),
                "COMPLETED",
                notes,
                db.databaseName()
        );
    }

    private void runRestore(Path restoreSource, String lowerName, DatabaseConnectionInfo db) {
        String username = requiredEnv("DB_USER");
        String password = requiredEnv("DB_PASSWORD");

        if (lowerName.endsWith(".sql")) {
            // Plain SQL dump: reset the schema, then replay the script.
            runChecked(
                    resolvePsqlPath(),
                    password,
                    "-h", db.host(),
                    "-p", db.port(),
                    "-U", username,
                    "-d", db.databaseName(),
                    "-v", "ON_ERROR_STOP=1",
                    "-c", "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
            );
            runChecked(
                    resolvePsqlPath(),
                    password,
                    "-h", db.host(),
                    "-p", db.port(),
                    "-U", username,
                    "-d", db.databaseName(),
                    "-v", "ON_ERROR_STOP=1",
                    "-f", restoreSource.toString()
            );
        } else {
            // Custom/directory format dump: pg_restore handles object cleanup.
            int exitCode = runProcess(
                    resolvePgRestorePath(),
                    password,
                    "-h", db.host(),
                    "-p", db.port(),
                    "-U", username,
                    "-d", db.databaseName(),
                    "--clean", "--if-exists", "--no-owner", "--no-privileges",
                    restoreSource.toString()
            );
            if (exitCode != 0 && exitCode != 1) {
                throw new IllegalStateException(
                        "Database restore failed. pg_restore exited with code " + exitCode);
            }
        }
    }

    private int runProcess(String executable, String password, String... args) {
        try {
            ProcessBuilder builder = new ProcessBuilder(Stream.concat(
                    Stream.of(executable), Stream.of(args)).toList());
            builder.environment().put("PGPASSWORD", password);
            Process process = builder.start();
            process.getOutputStream().close();
            int exitCode = process.waitFor();
            return exitCode;
        } catch (IOException | InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Restore command could not be executed", e);
        }
    }

    private void runChecked(String executable, String password, String... args) {
        int exitCode = runProcess(executable, password, args);
        if (exitCode != 0) {
            throw new IllegalStateException(
                    "Restore failed. " + executable + " exited with code " + exitCode);
        }
    }

    /**
     * Deletes oldest automatic backup files beyond {@code keep} count.
     * Only files matching the app's backup naming pattern are touched.
     */
    public void pruneOldBackups(int keep) {
        Path backupDir = resolveBackupDirectory();
        if (!Files.isDirectory(backupDir)) {
            return;
        }
        try (Stream<Path> stream = Files.list(backupDir)) {
            java.util.List<Path> backups = stream
                    .filter(Files::isRegularFile)
                    .filter(p -> p.getFileName().toString().matches(".*_backup_\\d{8}_\\d{6}\\.sql"))
                    .filter(p -> {
                        // Never auto-delete encrypted (manual) backups.
                        try {
                            return !BackupCipher.isEncrypted(p);
                        } catch (IOException e) {
                            return true;
                        }
                    })
                    .sorted(java.util.Comparator.comparingLong(p -> {
                        try {
                            return Files.getLastModifiedTime(p).toMillis();
                        } catch (IOException e) {
                            return 0L;
                        }
                    }))
                    .toList();
            int removeCount = backups.size() - Math.max(keep, 0);
            for (int i = 0; i < removeCount; i++) {
                try {
                    Files.deleteIfExists(backups.get(i));
                } catch (IOException e) {
                    // Best effort pruning; a locked file is skipped.
                }
            }
        } catch (IOException ignored) {
        }
    }

    private Path resolveBackupDirectory() {
        String configured = profileRepository != null
                ? profileRepository.findBackupDirectory().orElse(null)
                : null;

        Path dir;
        if (configured != null && !configured.isBlank()) {
            dir = Paths.get(configured.trim());
            if (!dir.isAbsolute()) {
                dir = Paths.get(System.getProperty("user.dir")).resolve(dir).normalize();
            }
        } else {
            dir = Paths.get(System.getProperty("user.dir"), "backups");
        }
        return dir;
    }

    private Path resolveBackupPath(String backupFile) {
        if (backupFile == null || backupFile.isBlank()) {
            throw new IllegalArgumentException("Backup file path is required.");
        }

        Path candidate = Paths.get(backupFile);
        if (candidate.isAbsolute()) {
            return candidate;
        }

        return resolveBackupDirectory().resolve(backupFile).normalize();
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
        return resolvePgBin("PG_DUMP", "pg_dump.exe");
    }

    private String resolvePgRestorePath() {
        return resolvePgBin("PG_RESTORE", "pg_restore.exe");
    }

    private String resolvePsqlPath() {
        return resolvePgBin("PSQL", "psql.exe");
    }

    private String resolvePgBin(String envKey, String exeName) {
        String binDir = System.getProperty("pg.bin.dir");
        return Stream.of(
                        System.getenv(envKey),
                        binDir == null || binDir.isBlank() ? null : Paths.get(binDir, exeName).toString(),
                        "C:\\Program Files\\PostgreSQL\\18\\bin\\" + exeName,
                        "C:\\Program Files\\PostgreSQL\\17\\bin\\" + exeName,
                        "C:\\Program Files\\PostgreSQL\\16\\bin\\" + exeName,
                        exeName
                )
                .filter(value -> value != null && !value.isBlank())
                .findFirst()
                .orElse(exeName);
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
