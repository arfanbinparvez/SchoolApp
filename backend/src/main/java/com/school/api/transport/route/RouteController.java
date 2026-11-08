package com.school.api.transport.route;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import com.school.api.transport.studentroute.RouteStudentResponse;
import com.school.api.transport.studentroute.StudentRouteService;

@RestController
@RequestMapping("/api/routes")
public class RouteController {

    private final RouteService service;
    private final StudentRouteService studentRouteService;

    public RouteController(RouteService service, StudentRouteService studentRouteService) {
        this.service = service;
        this.studentRouteService = studentRouteService;
    }

    // Get all active routes
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_ROUTE_VIEW')")
    public List<RouteResponse> list() {
        return service.findAll();
    }

    // Get a route by ID
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROUTE_VIEW')")
    public RouteResponse getById(@PathVariable long id) {
        return service.findById(id);
    }

    @GetMapping("/{id}/students")
    @PreAuthorize("hasAuthority('PERM_ROUTE_VIEW')")
    public List<RouteStudentResponse> findCurrentStudents(@PathVariable long id) {
        return studentRouteService.findCurrentStudentsByRoute(id);
    }

    // Create a route
    @PostMapping
    @PreAuthorize("hasAuthority('PERM_ROUTE_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public RouteResponse create(
            @Valid @RequestBody RouteRequest request) {

        return service.create(request);
    }

    // Update a route
    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROUTE_MANAGE')")
    public RouteResponse update(
            @PathVariable long id,
            @Valid @RequestBody RouteRequest request) {

        return service.update(id, request);
    }

    // Activate a route
    @PatchMapping("/{id}/activate")
    @PreAuthorize("hasAuthority('PERM_ROUTE_MANAGE')")
    public RouteResponse activate(@PathVariable long id) {
        return service.activate(id);
    }

    // Delete a route (hard delete)
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROUTE_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }
}

