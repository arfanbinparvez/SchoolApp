package com.school.api.student.enrollment;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Validated
public class EnrollmentController {

    private static final String XLSX_CONTENT_TYPE =
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private final EnrollmentService service;

    public EnrollmentController(EnrollmentService service) {
        this.service = service;
    }

    // Create enrollment
    @PostMapping("/enrollments")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_CREATE')")
    public ResponseEntity<EnrollmentView> enroll(
            @Valid @RequestBody EnrollmentRequest request
    ) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(service.enroll(request));
    }

    // Update roll number and concession
    @PutMapping("/enrollments/{id}")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_UPDATE')")
    public ResponseEntity<EnrollmentView> update(
            @PathVariable @Positive Integer id,
            @Valid @RequestBody EnrollmentUpdate request
    ) {
        return ResponseEntity.ok(service.update(id, request));
    }

    // Get one enrollment
    @GetMapping("/enrollments/{id}")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public ResponseEntity<EnrollmentView> getEnrollment(
            @PathVariable @Positive Integer id
    ) {
        return ResponseEntity.ok(service.getEnrollment(id));
    }

    // Get all enrollments of a student
    @GetMapping("/students/{studentId}/enrollments")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public ResponseEntity<List<EnrollmentView>> getStudentEnrollments(
            @PathVariable @Positive Integer studentId
    ) {
        return ResponseEntity.ok(
                service.getStudentEnrollments(studentId)
        );
    }

    // Get movement history for a student
    @GetMapping("/students/{studentId}/movements")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public ResponseEntity<List<EnrollmentRepository.MovementView>> getMovements(
            @PathVariable @Positive Integer studentId
    ) {
        return ResponseEntity.ok(service.getMovements(studentId));
    }

    // Get active students in a class for a particular year
    @GetMapping("/classes/{classId}/roster")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public ResponseEntity<List<RosterRow>> getRoster(
            @PathVariable @Positive Integer classId,
            @RequestParam @Positive Integer yearId
    ) {
        return ResponseEntity.ok(
                service.getRoster(classId, yearId)
        );
    }

    // Export roster as CSV
    @GetMapping("/classes/{classId}/roster/export-csv")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public ResponseEntity<String> exportRosterCsv(
            @PathVariable @Positive Integer classId,
            @RequestParam @Positive Integer yearId
    ) {
        String csv = service.exportRosterCsv(classId, yearId);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentDisposition(
                ContentDisposition.attachment()
                        .filename("roster.csv")
                        .build()
        );
        headers.setContentType(MediaType.parseMediaType("text/csv"));
        return ResponseEntity.ok()
                .headers(headers)
                .body(csv);
    }

    // Export roster as an editable Excel workbook
    @GetMapping(value = "/classes/{classId}/roster/export-xlsx", produces = XLSX_CONTENT_TYPE)
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public ResponseEntity<byte[]> exportRosterXlsx(
            @PathVariable @Positive Integer classId,
            @RequestParam @Positive Integer yearId
    ) {
        byte[] workbook = service.exportRosterXlsx(classId, yearId);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentDisposition(
                ContentDisposition.attachment()
                        .filename("roster.xlsx")
                        .build()
        );
        headers.setContentType(MediaType.parseMediaType(XLSX_CONTENT_TYPE));
        return new ResponseEntity<>(workbook, headers, HttpStatus.OK);
    }

    // Import roster Excel workbook (same columns as the export)
    @PostMapping("/classes/{classId}/roster/import-xlsx")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_UPDATE')")
    public ResponseEntity<Integer> importRosterXlsx(
            @PathVariable @Positive Integer classId,
            @RequestParam @Positive Integer yearId,
            @Valid @RequestBody RosterXlsxImportRequest request
    ) {
        int updated = service.importRosterXlsx(classId, yearId, request.decode());
        return ResponseEntity.ok(updated);
    }

    // Import roster CSV
    @PostMapping("/classes/{classId}/roster/import-csv")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_UPDATE')")
    public ResponseEntity<Integer> importRosterCsv(
            @PathVariable @Positive Integer classId,
            @RequestParam @Positive Integer yearId,
            @RequestBody Map<String, String> request
    ) {
        String csvText = request.get("csvText");
        int updated = service.importRosterCsv(classId, yearId, csvText);
        return ResponseEntity.ok(updated);
    }

    // Get the next available roll number for a class in a particular year
    @GetMapping("/classes/{classId}/next-roll-number")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public ResponseEntity<Integer> nextRollNumber(
            @PathVariable @Positive Integer classId,
            @RequestParam @Positive Integer yearId
    ) {
        return ResponseEntity.ok(service.getNextRollNumber(classId, yearId));
    }
}

