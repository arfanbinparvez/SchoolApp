package com.school.api.backup;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BackupServiceTest {

    @TempDir
    Path tempDir;

    private BackupService service() {
        return new BackupService(mock(BackupRepository.class));
    }

    @Test
    void restoreBackup_requiresConfirmation() throws Exception {
        Path file = tempDir.resolve("b_backup_20260101_000000.sql");
        Files.writeString(file, "SELECT 1;\n");

        BackupRestoreRequest request = new BackupRestoreRequest(file.toString(), null, false);

        assertThrows(BadRequestException.class, () -> service().restoreBackup(request));
    }

    @Test
    void restoreBackup_missingFileThrowsNotFound() {
        Path missing = tempDir.resolve("does_not_exist_backup_20260101_000000.sql");

        BackupRestoreRequest request = new BackupRestoreRequest(missing.toString(), null, true);

        assertThrows(NotFoundException.class, () -> service().restoreBackup(request));
    }

    @Test
    void restoreBackup_rejectsUnsupportedExtension() throws Exception {
        Path file = tempDir.resolve("backup_20260101_000000.txt");
        Files.writeString(file, "data\n");

        BackupRestoreRequest request = new BackupRestoreRequest(file.toString(), null, true);

        assertThrows(IllegalArgumentException.class, () -> service().restoreBackup(request));
    }

    @Test
    void restoreBackup_rejectsEmptyFile() throws Exception {
        Path file = tempDir.resolve("b_backup_20260101_000000.sql");
        Files.writeString(file, "");

        BackupRestoreRequest request = new BackupRestoreRequest(file.toString(), null, true);

        assertThrows(IllegalArgumentException.class, () -> service().restoreBackup(request));
    }

    @Test
    void restoreBackup_encryptedFileRequiresPassphrase() throws Exception {
        Path file = tempDir.resolve("b_backup_20260101_000000.sql");
        // SBA1 magic header marks the file as encrypted; rest is irrelevant here.
        Files.write(file, new byte[]{'S', 'B', 'A', '1', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28});

        BackupRestoreRequest request = new BackupRestoreRequest(file.toString(), null, true);

        assertThrows(BadRequestException.class, () -> service().restoreBackup(request));
    }
}
