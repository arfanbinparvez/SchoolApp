package com.school.api.academic.schoolclass;

import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/classes")
public class ClassImportExportController {

    private final ClassImportExportService service;

    public ClassImportExportController(ClassImportExportService service) {
        this.service = service;
    }

    @GetMapping("/export")
    @PreAuthorize("hasAuthority('PERM_EXPORT')")
    public String exportCsv(@RequestParam Integer yearId) {
        return service.exportCsv(yearId);
    }

    @GetMapping(value = "/export-xlsx", produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    @PreAuthorize("hasAuthority('PERM_EXPORT')")
    public ResponseEntity<byte[]> exportXlsx(@RequestParam Integer yearId) {
        byte[] workbook = service.exportXlsx(yearId);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentDisposition(
                ContentDisposition.attachment()
                        .filename("classes.xlsx")
                        .build()
        );
        headers.setContentType(MediaType.parseMediaType(
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));

        return new ResponseEntity<>(workbook, headers, HttpStatus.OK);
    }

    @PostMapping("/import")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_IMPORT')")
    public ClassCsvImportSummary importCsv(@Valid @RequestBody ClassCsvImportRequest request) {
        return service.importCsv(request);
    }
}
