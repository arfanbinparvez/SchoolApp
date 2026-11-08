package com.school.api.reporting;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService service;

    public ReportController(ReportService service) {
        this.service = service;
    }

    @GetMapping("/admin")
    @PreAuthorize("hasAuthority('PERM_DUES_VIEW')")
    public ReportSummary adminReport() {
        return service.getAdminSummary();
    }
}
