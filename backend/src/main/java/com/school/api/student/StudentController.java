package com.school.api.student;

import com.school.api.common.IdResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class StudentController {

    private final StudentService service;
    private final SiblingService siblings;

    public StudentController(
            StudentService service,
            SiblingService siblings) {
        this.service = service;
        this.siblings = siblings;
    }

    @PostMapping("/students")
    @ResponseStatus(HttpStatus.CREATED)
    public IdResponse create(@Valid @RequestBody StudentCreateRequest req) {
        return new IdResponse(service.create(req));
    }

    @GetMapping("/students")
    public List<StudentListItem> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) Long yearId,
            @RequestParam(defaultValue = "50") int limit,
            @RequestParam(defaultValue = "0") int offset) {

        return service.search(q, classId, yearId, limit, offset);
    }

    @GetMapping("/students/{id}")
    public StudentDetail detail(@PathVariable long id) {
        return service.detail(id);
    }

    @PutMapping("/students/{id}")
    public StudentDetail update(
            @PathVariable long id,
            @Valid @RequestBody StudentInput in) {

        service.update(id, in);
        return service.detail(id);
    }

    @PutMapping("/families/{id}")
    public void updateFamily(
            @PathVariable long id,
            @Valid @RequestBody FamilyInput in) {

        service.updateFamily(id, in);
    }

    @PostMapping("/students/sibling-candidates")
    public List<SiblingCandidate> siblingCandidates(
            @Valid @RequestBody FamilyInput family) {

        return siblings.candidates(family);
    }
}