package com.school.api.category;

import com.school.api.common.NotFoundException;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {

    private final CategoryRepository repo;

    public CategoryController(CategoryRepository repo) {
        this.repo = repo;
    }

    // Get all active categories
    @GetMapping
    public List<Category> list() {
        return repo.findAll();
    }

    // Create a category
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Category create(@Valid @RequestBody CategoryRequest request) {
        long id = repo.insert(request.name());

        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Category not found")
        );
    }

    // Update a category
    @PutMapping("/{id}")
    public Category update(
            @PathVariable long id,
            @Valid @RequestBody CategoryRequest request) {

        if (repo.update(id, request.name()) == 0) {
            throw new NotFoundException("Category not found");
        }

        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Category not found")
        );
    }

    // Deactivate a category
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable long id) {
        if (repo.deactivate(id) == 0) {
            throw new NotFoundException("Category not found");
        }
    }
}