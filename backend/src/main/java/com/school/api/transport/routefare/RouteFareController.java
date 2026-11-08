
package com.school.api.transport.routefare;

import com.school.api.security.auth.AuthPrincipal;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/route-fares")
public class RouteFareController {

    private final RouteFareService service;

    public RouteFareController(RouteFareService service) {
        this.service = service;
    }

    // List route fares with optional filters
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_ROUTE_VIEW')")
    public List<RouteFareResponse.Fare> findAll(
            @RequestParam(required = false) Long routeId,
            @RequestParam(required = false) Long academicYearId) {

        return service.findAll(routeId, academicYearId);
    }

    // Get one route fare
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROUTE_VIEW')")
    public RouteFareResponse.Fare findById(
            @PathVariable long id) {

        return service.findById(id);
    }

    // Get route fare change history
    @GetMapping("/{id}/history")
    @PreAuthorize("hasAuthority('PERM_ROUTE_VIEW')")
    public List<RouteFareResponse.History> findHistory(
            @PathVariable long id) {

        return service.findHistory(id);
    }

    // Create a route fare
    @PostMapping
    @PreAuthorize("hasAuthority('PERM_ROUTE_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public RouteFareResponse.Fare create(
            @Valid @RequestBody RouteFareRequest.Create request) {

        return service.create(request);
    }

    // Update a route fare
    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ROUTE_MANAGE')")
    public RouteFareResponse.Fare update(
            @PathVariable long id,
            @Valid @RequestBody RouteFareRequest.Update request,
            @AuthenticationPrincipal AuthPrincipal principal) {

        return service.update(
                id,
                request,
                principal.id()
        );
    }
}


