package com.school.api.enrollment;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@Validated
public class EnrollmentController {

    private final EnrollmentService service;

    public EnrollmentController(EnrollmentService service) {
        this.service = service;
    }

    // Create enrollment
    @PostMapping("/enrollments")
    public ResponseEntity<EnrollmentView> enroll(
            @Valid @RequestBody EnrollmentRequest request
    ) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(service.enroll(request));
    }

    // Update roll number and concession
    @PutMapping("/enrollments/{id}")
    public ResponseEntity<EnrollmentView> update(
            @PathVariable @Positive Integer id,
            @Valid @RequestBody EnrollmentUpdate request
    ) {
        return ResponseEntity.ok(service.update(id, request));
    }

    // Get one enrollment
    @GetMapping("/enrollments/{id}")
    public ResponseEntity<EnrollmentView> getEnrollment(
            @PathVariable @Positive Integer id
    ) {
        return ResponseEntity.ok(service.getEnrollment(id));
    }

    // Get all enrollments of a student
    @GetMapping("/students/{studentId}/enrollments")
    public ResponseEntity<List<EnrollmentView>> getStudentEnrollments(
            @PathVariable @Positive Integer studentId
    ) {
        return ResponseEntity.ok(
                service.getStudentEnrollments(studentId)
        );
    }

    // Get active students in a class for a particular year
    @GetMapping("/classes/{classId}/roster")
    public ResponseEntity<List<RosterRow>> getRoster(
            @PathVariable @Positive Integer classId,
            @RequestParam @Positive Integer yearId
    ) {
        return ResponseEntity.ok(
                service.getRoster(classId, yearId)
        );
    }
}