package com.school.api.transport.route;

import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class RouteService {

    private final RouteRepository repo;
    private final AuditService auditService;

    public RouteService(RouteRepository repo, AuditService auditService) {
        this.repo = repo;
        this.auditService = auditService;
    }

    // Get all active routes
    @Transactional(readOnly = true)
    public List<RouteResponse> findAll() {
        return repo.findAll();
    }

    // Get a route by ID
    @Transactional(readOnly = true)
    public RouteResponse findById(long id) {

        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Route not found")
        );
    }

    // Create a route
    @Transactional
    public RouteResponse create(RouteRequest request) {

        long id = repo.insert(request.name());
        auditService.record(
                "INSERT",
                "route",
                id,
                null,
                "{\"name\":\"" + jsonString(request.name()) + "\"}"
        );

        return findById(id);
    }

    // Update a route
    @Transactional
    public RouteResponse update(long id, RouteRequest request) {

        RouteResponse existing = findById(id);

        if (repo.update(id, request.name()) == 0) {
            throw new NotFoundException("Active route not found");
        }

        auditService.record(
                "UPDATE",
                "route",
                id,
                "{\"name\":\"" + jsonString(existing.name()) + "\"}",
                "{\"name\":\"" + jsonString(request.name()) + "\"}"
        );

        return findById(id);
    }

    // Activate a route
    @Transactional
    public RouteResponse activate(long id) {

        if (repo.findById(id).isEmpty()) {
            throw new NotFoundException("Route not found");
        }

        repo.activate(id);
        auditService.record(
                "UPDATE",
                "route",
                id,
                null,
                "{\"is_active\":true}"
        );

        return findById(id);
    }

    // Delete a route (hard delete). Cascades to student_route and route_fare rows.
    @Transactional
    public void delete(long id) {

        if (repo.findById(id).isEmpty()) {
            throw new NotFoundException("Route not found");
        }

        int deleted = repo.delete(id);
        if (deleted == 0) {
            throw new NotFoundException("Route not found");
        }

        auditService.record(
                "DELETE",
                "route",
                id,
                null,
                null
        );
    }

    private String jsonString(String value) {
        if (value == null) {
            return "null";
        }
        StringBuilder result = new StringBuilder();
        for (char ch : value.toCharArray()) {
            switch (ch) {
                case '\\' -> result.append("\\\\");
                case '"' -> result.append("\\\"");
                case '\n' -> result.append("\\n");
                case '\r' -> result.append("\\r");
                case '\t' -> result.append("\\t");
                default -> result.append(ch);
            }
        }
        return result.toString();
    }
}

