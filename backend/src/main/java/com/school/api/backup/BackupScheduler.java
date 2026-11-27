package com.school.api.backup;

import com.school.api.settings.SchoolProfileRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/**
 * Creates a daily database backup at the time configured in the school
 * profile (auto_backup_time, interpreted as IST) and prunes old backups
 * beyond the retention limit. Automatic backups are unencrypted; use the
 * manual backup option with a passphrase for encrypted copies.
 */
@Component
public class BackupScheduler {

    private static final Logger log = LoggerFactory.getLogger(BackupScheduler.class);
    private static final int RETENTION_COUNT = 14;
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");
    private static final String DEFAULT_TIME = "02:30";

    private final BackupService service;
    private final SchoolProfileRepository profileRepository;
    private LocalDate lastRunDate;

    public BackupScheduler(BackupService service, SchoolProfileRepository profileRepository) {
        this.service = service;
        this.profileRepository = profileRepository;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
    public void checkScheduledBackup() {
        String configured = profileRepository.findAutoBackupTime().orElse(DEFAULT_TIME);
        String nowHHmm = LocalTime.now(IST).format(HHMM);
        LocalDate today = LocalDate.now(IST);

        if (!configured.equals(nowHHmm) || today.equals(lastRunDate)) {
            return;
        }

        lastRunDate = today;
        try {
            BackupResponse backup = service.createBackup(null);
            service.pruneOldBackups(RETENTION_COUNT);
            log.info("Scheduled backup completed: {}", backup.fileName());
        } catch (Exception e) {
            log.error("Scheduled backup failed", e);
        }
    }
}
