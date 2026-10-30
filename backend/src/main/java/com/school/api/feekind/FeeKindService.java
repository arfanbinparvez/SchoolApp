package com.school.api.feekind;

import com.school.api.common.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class FeeKindService {

    private final FeeKindRepository repo;

    public FeeKindService(FeeKindRepository repo) {
        this.repo = repo;
    }

    // Get all active fee kinds
    @Transactional(readOnly = true)
    public List<FeeKindResponse> findAll() {
        return repo.findAll();
    }

    // Get a fee kind by ID
    @Transactional(readOnly = true)
    public FeeKindResponse findById(long id) {

        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Fee kind not found")
        );
    }

    // Create a fee kind
    @Transactional
    public FeeKindResponse create(FeeKindRequest request) {

        long id = repo.insert(request);

        return findById(id);
    }

    // Update a fee kind
    @Transactional
    public FeeKindResponse update(long id, FeeKindRequest request) {

        if (repo.update(id, request) == 0) {
            throw new NotFoundException("Active fee kind not found");
        }

        return findById(id);
    }

    // Activate a fee kind
    @Transactional
    public FeeKindResponse activate(long id) {

        if (repo.findById(id).isEmpty()) {
            throw new NotFoundException("Fee kind not found");
        }

        repo.activate(id);

        return findById(id);
    }

    // Deactivate a fee kind
    @Transactional
    public void deactivate(long id) {

        if (repo.findById(id).isEmpty()) {
            throw new NotFoundException("Fee kind not found");
        }

        repo.deactivate(id);
    }
}