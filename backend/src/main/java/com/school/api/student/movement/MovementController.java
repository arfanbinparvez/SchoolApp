
package com.school.api.student.movement;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Validated
@RequestMapping("/api/enrollments")
public class MovementController {

    private final MovementService service;

    public MovementController(MovementService service) {
        this.service = service;
    }

    // Move student to another class or section
    @PostMapping("/{enrollmentId}/movements")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_UPDATE')")
    public ResponseEntity<MovementView> move(
            @PathVariable @Positive Integer enrollmentId,
            @Valid @RequestBody MovementRequest request
    ) {
        MovementView result = service.move(enrollmentId, request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(result);
    }

    // View movement history
    @GetMapping("/{enrollmentId}/movements")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public List<MovementView> history(
            @PathVariable @Positive Integer enrollmentId
    ) {
        return service.history(enrollmentId);
    }
}


