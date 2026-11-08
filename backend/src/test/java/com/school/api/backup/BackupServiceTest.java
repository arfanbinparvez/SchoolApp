package com.school.api.backup;

import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BackupServiceTest {

    @Test
    void restoreBackup_recordsValidationInRestoreLog() throws Exception {
        BackupRepository repository = mock(BackupRepository.class);
        Path tempFile = Files.createTempFile("sample_backup", ".sql");
        String fileName = tempFile.getFileName().toString();

        when(repository.findBackupIdByFileName(fileName)).thenReturn(Optional.of(17L));
        when(repository.insertRestoreRecord(eq(17L), eq("VALIDATED"), isNull(), contains("Staged restore")))
                .thenReturn(99L);

        Files.writeString(tempFile, "-- backup snapshot\nSELECT 1;\n");

        BackupService service = new BackupService(repository);

        BackupRestoreResponse response = service.restoreBackup(new BackupRestoreRequest(tempFile.toString()));

        assertTrue(response.success());
        assertEquals("VALIDATED_STAGING_ONLY", response.status());
        verify(repository).findBackupIdByFileName(fileName);
        verify(repository).insertRestoreRecord(eq(17L), eq("VALIDATED"), isNull(), contains("Staged restore"));
    }
}
