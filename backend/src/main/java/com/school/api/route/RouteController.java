package com.school.api.route;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/routes")
public class RouteController {

    private final RouteService service;

    public RouteController(RouteService service) {
        this.service = service;
    }

    // Get all active routes
    @GetMapping
    public List<RouteResponse> list() {
        return service.findAll();
    }

    // Get a route by ID
    @GetMapping("/{id}")
    public RouteResponse getById(@PathVariable long id) {
        return service.findById(id);
    }

    // Create a route
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RouteResponse create(
            @Valid @RequestBody RouteRequest request) {

        return service.create(request);
    }

    // Update a route
    @PutMapping("/{id}")
    public RouteResponse update(
            @PathVariable long id,
            @Valid @RequestBody RouteRequest request) {

        return service.update(id, request);
    }

    // Activate a route
    @PatchMapping("/{id}/activate")
    public RouteResponse activate(@PathVariable long id) {
        return service.activate(id);
    }

    // Deactivate a route
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable long id) {
        service.deactivate(id);
    }
}