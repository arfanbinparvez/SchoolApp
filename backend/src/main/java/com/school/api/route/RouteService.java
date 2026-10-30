package com.school.api.route;

import com.school.api.common.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class RouteService {

    private final RouteRepository repo;

    public RouteService(RouteRepository repo) {
        this.repo = repo;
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

        return findById(id);
    }

    // Update a route
    @Transactional
    public RouteResponse update(long id, RouteRequest request) {

        if (repo.update(id, request.name()) == 0) {
            throw new NotFoundException("Active route not found");
        }

        return findById(id);
    }

    // Activate a route
    @Transactional
    public RouteResponse activate(long id) {

        if (repo.findById(id).isEmpty()) {
            throw new NotFoundException("Route not found");
        }

        repo.activate(id);

        return findById(id);
    }

    // Deactivate a route
    @Transactional
    public void deactivate(long id) {

        if (repo.findById(id).isEmpty()) {
            throw new NotFoundException("Route not found");
        }

        repo.deactivate(id);
    }
}