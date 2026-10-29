
package com.school.api.schoolclass;

import com.school.api.common.NotFoundException;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DuplicateKeyException;

import java.util.List;

@RestController
@RequestMapping("/api/classes")
public class ClassController {

    private final ClassRepository repo;

    public ClassController(ClassRepository repo) {
        this.repo = repo;
    }

    // Get all classes
    @GetMapping
    public List<SchoolClass> list() {
        return repo.findAll();
    }

    // Create a class
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SchoolClass create(@Valid @RequestBody ClassRequest request) {
        try {
        long id = repo.insert(request);
        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Class not found"));
     } catch (DuplicateKeyException e) {
        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "A class with this grade and section already exists."
        );
        }
    }
    // Update a class
    @PutMapping("/{id}")
    public SchoolClass update(
        @PathVariable long id,
        @Valid @RequestBody ClassRequest request) {

    try {
        if (repo.update(id, request) == 0) {
            throw new NotFoundException("Class not found");
        }

        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Class not found"));

    } catch (DuplicateKeyException e) {
        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "A class with this grade and section already exists."
        );
    }
    }

    // Deactivate a class
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable long id) {
        if (repo.deactivate(id) == 0) {
            throw new NotFoundException("Class not found");
        }
    }
}
