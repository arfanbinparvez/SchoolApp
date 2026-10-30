package com.school.api.feekind;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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

    // Get a fee kind by ID
    @GetMapping("/{id}")
    public FeeKindResponse getById(@PathVariable long id) {
        return service.findById(id);
    }

    // Create a fee kind
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FeeKindResponse create(
            @Valid @RequestBody FeeKindRequest request) {

        return service.create(request);
    }

    // Update a fee kind
    @PutMapping("/{id}")
    public FeeKindResponse update(
            @PathVariable long id,
            @Valid @RequestBody FeeKindRequest request) {

        return service.update(id, request);
    }

    // Activate a fee kind
    @PatchMapping("/{id}/activate")
    public FeeKindResponse activate(@PathVariable long id) {
        return service.activate(id);
    }

    // Deactivate a fee kind
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable long id) {
        service.deactivate(id);
    }
}