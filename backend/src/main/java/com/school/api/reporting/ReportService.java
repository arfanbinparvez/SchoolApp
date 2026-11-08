package com.school.api.reporting;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportService {

    private final ReportRepository repo;

    public ReportService(ReportRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public ReportSummary getAdminSummary() {
        return repo.findAdminSummary();
    }
}
