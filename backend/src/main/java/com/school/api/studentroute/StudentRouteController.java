package com.school.api.studentroute;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/enrollments/{enrollmentId}/route-assignments")
public class StudentRouteController {

    private final StudentRouteService service;

    public StudentRouteController(StudentRouteService service) {
        this.service = service;
    }

    // Get complete route assignment history
    @GetMapping
    public List<StudentRouteResponse> findHistory(
            @PathVariable long enrollmentId) {

        return service.findHistory(enrollmentId);
    }

    // Get current route assignment
    @GetMapping("/current")
    public StudentRouteResponse findCurrent(
            @PathVariable long enrollmentId) {

        return service.findCurrent(enrollmentId);
    }

    // Assign a route for the first time
    @PostMapping
    public ResponseEntity<StudentRouteResponse> assign(
            @PathVariable long enrollmentId,
            @Valid @RequestBody StudentRouteRequest request) {

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.assign(enrollmentId, request));
    }

    // Change an existing route
    @PostMapping("/change")
    public StudentRouteResponse changeRoute(
            @PathVariable long enrollmentId,
            @Valid @RequestBody StudentRouteChangeRequest request) {

        return service.changeRoute(enrollmentId, request);
    }

    // End an existing route assignment
    @PatchMapping("/{assignmentId}/end")
    public ResponseEntity<Void> endAssignment(
            @PathVariable long enrollmentId,
            @PathVariable long assignmentId,
            @Valid @RequestBody StudentRouteEndRequest request) {

        service.endAssignment(assignmentId, request);

        return ResponseEntity.noContent().build();
    }
}