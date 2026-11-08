package com.school.api.finance.feekind;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/fee-kinds")
public class FeeKindController {

    private final FeeKindService service;

    public FeeKindController(FeeKindService service) {
        this.service = service;
    }

    // Get all active fee kinds
    @GetMapping
    public List<FeeKindResponse> list() {
        return service.findAll();
    }

    // Get all fee kinds including deleted ones
    @GetMapping("/all")
    public List<FeeKindResponse> listAllIncludingDeleted() {
        return service.findAllIncludingDeleted();
    }

    // Get a fee kind by ID
    @GetMapping("/{id}")
    public FeeKindResponse getById(@PathVariable long id) {
        return service.findById(id);
    }

    @GetMapping("/{id}/usage")
    public FeeKindUsageResponse usage(@PathVariable long id) {
        return service.findUsage(id);
    }

    // Create a fee kind
    @PostMapping
    @PreAuthorize("hasAuthority('PERM_FEE_STRUCTURE_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public FeeKindResponse create(
            @Valid @RequestBody FeeKindRequest request) {

        return service.create(request);
    }

    // Update a fee kind
    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_FEE_STRUCTURE_MANAGE')")
    public FeeKindResponse update(
            @PathVariable long id,
            @Valid @RequestBody FeeKindRequest request) {

        return service.update(id, request);
    }

    // Activate a fee kind
    @PatchMapping("/{id}/activate")
    @PreAuthorize("hasAuthority('PERM_FEE_STRUCTURE_MANAGE')")
    public FeeKindResponse activate(@PathVariable long id) {
        return service.activate(id);
    }

    @GetMapping("/{id}/assignments-count")
    public int assignmentsCount(@PathVariable long id) {
        return service.countAssignments(id);
    }

    // Hard delete a fee kind. Cascades to fee_charge, fee_payment, fee_structure, route_fare rows.
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_FEE_STRUCTURE_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }
}

