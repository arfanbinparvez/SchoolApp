
package com.school.api.academic.schoolclass;

import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DuplicateKeyException;

import java.util.List;
import java.util.Optional;
import jakarta.validation.constraints.Positive;

@RestController
@RequestMapping("/api/classes")
public class ClassController {

    private final ClassRepository repo;
    private final AuditService auditService;

    public ClassController(ClassRepository repo, AuditService auditService) {
        this.repo = repo;
        this.auditService = auditService;
    }

    // Get all classes, optionally filtered by academic year
    @GetMapping
    public List<SchoolClass> list(@RequestParam(required = false) Integer yearId) {
        return repo.findAll(yearId);
    }

    // Create a class
    @PostMapping
    @PreAuthorize("hasAuthority('PERM_CLASS_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public SchoolClass create(@Valid @RequestBody ClassRequest request) {
        if (request.academicYearId() == null || request.academicYearId() <= 0
                || !repo.academicYearExists(request.academicYearId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a valid academic year.");
        }
        Optional<SchoolClass> existing = repo.findByGradeAndSection(request.grade(), request.cleanSection(), request.academicYearId());
        if (existing.isPresent()) {
            SchoolClass match = existing.get();
            if (match.isActive()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "A class with this grade and section already exists in this academic year."
                );
            }
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                        "This class is deactivated in this academic year. Activate it from the deactivated classes section."
            );
        }

        try {
        long id = repo.insert(request);

        auditService.record(
                "INSERT",
                "class",
                id,
                null,
                "{\"grade\":\"" + jsonString(request.grade()) + "\",\"section\":\"" + jsonString(request.cleanSection()) + "\",\"academic_year_id\":" + request.academicYearId() + "}"
        );

        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Class not found"));
     } catch (DuplicateKeyException e) {
        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "A class with this grade and section already exists in this academic year."
        );
        }
    }
    // Update a class
    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_CLASS_MANAGE')")
    public SchoolClass update(
        @PathVariable long id,
        @Valid @RequestBody ClassRequest request) {

    try {
        SchoolClass existing = repo.findById(id)
                .orElseThrow(() -> new NotFoundException("Class not found"));

        if (repo.existsSameClass(request, existing.academicYearId(), existing.id()) && !(existing.grade().equalsIgnoreCase(request.grade())
                && java.util.Objects.equals(existing.section(), request.cleanSection()))) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A class with this grade and section already exists in this academic year."
            );
        }

        if (repo.update(id, request) == 0) {
            throw new NotFoundException("Class not found");
        }

        auditService.record(
                "UPDATE",
                "class",
                id,
                "{\"grade\":\"" + jsonString(existing.grade()) + "\",\"section\":\"" + jsonString(existing.section()) + "\"}",
                "{\"grade\":\"" + jsonString(request.grade()) + "\",\"section\":\"" + jsonString(request.cleanSection()) + "\"}"
        );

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
    @PreAuthorize("hasAuthority('PERM_CLASS_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable long id) {
        SchoolClass existing = repo.findById(id)
                .orElseThrow(() -> new NotFoundException("Class not found"));

        if (repo.countActiveEnrollments(id) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Class contains students. Move them to another class before deactivating."
            );
        }

        if (repo.deactivate(id) == 0) {
            throw new NotFoundException("Class not found");
        }

        auditService.record(
                "UPDATE",
                "class",
                id,
                "{\"grade\":\"" + jsonString(existing.grade()) + "\",\"section\":\"" + jsonString(existing.section()) + "\",\"is_active\":true}",
                "{\"grade\":\"" + jsonString(existing.grade()) + "\",\"section\":\"" + jsonString(existing.section()) + "\",\"is_active\":false}"
        );
    }

    // Get all deactivated classes
    @GetMapping("/deactivated")
    @PreAuthorize("hasAuthority('PERM_CLASS_MANAGE')")
    public List<SchoolClass> listDeactivated(@RequestParam @Positive Integer yearId) {
        return repo.findDeactivated(yearId);
    }

    // Activate a class
    @PatchMapping("/{id}/activate")
    @PreAuthorize("hasAuthority('PERM_CLASS_MANAGE')")
    @ResponseStatus(HttpStatus.OK)
    public SchoolClass activate(@PathVariable long id) {
        SchoolClass existing = repo.findById(id)
                .orElseThrow(() -> new NotFoundException("Class not found"));

        if (repo.activate(id) == 0) {
            throw new NotFoundException("Class not found");
        }

        auditService.record(
                "UPDATE",
                "class",
                id,
                "{\"grade\":\"" + jsonString(existing.grade()) + "\",\"section\":\"" + jsonString(existing.section()) + "\",\"is_active\":false}",
                "{\"grade\":\"" + jsonString(existing.grade()) + "\",\"section\":\"" + jsonString(existing.section()) + "\",\"is_active\":true}"
        );

        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Class not found"));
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


