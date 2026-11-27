package com.school.api.student;

import com.school.api.common.IdResponse;
import com.school.api.security.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
    @PreAuthorize("hasAuthority('PERM_STUDENT_CREATE')")
    public IdResponse create(@Valid @RequestBody StudentCreateRequest req) {
        return new IdResponse(service.create(req));
    }

    @GetMapping("/students")
    @PreAuthorize("hasAuthority('PERM_STUDENT_VIEW')")
    public List<StudentListItem> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) Long yearId,
            @RequestParam(required = false) String grade,
            @RequestParam(required = false) String section,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String admissionNumber,
            @RequestParam(required = false) String fatherName,
            @RequestParam(defaultValue = "50") int limit,
            @RequestParam(defaultValue = "0") int offset,
            @RequestParam(defaultValue = "false") boolean includeDiscontinued) {

        return service.search(q, classId, yearId, grade, section, name, admissionNumber, fatherName,
                limit, offset, includeDiscontinued);
    }

    @GetMapping("/students/active-count")
    @PreAuthorize("hasAuthority('PERM_STUDENT_VIEW')")
    public long countActive() {
        return service.countActive();
    }

    @GetMapping("/students/{id}")
    @PreAuthorize("hasAuthority('PERM_STUDENT_VIEW')")
    public StudentDetail detail(
            @PathVariable long id,
            @RequestParam(defaultValue = "false") boolean viewSensitive,
            @AuthenticationPrincipal AuthPrincipal principal) {

        return service.detail(id, principal, viewSensitive);
    }

    @PutMapping("/students/{id}")
    @PreAuthorize("hasAuthority('PERM_STUDENT_UPDATE')")
    public StudentDetail update(
            @PathVariable long id,
            @Valid @RequestBody StudentInput in,
            @AuthenticationPrincipal AuthPrincipal principal) {

        service.update(id, in);
        return service.detail(id, principal, false);
    }

    @PutMapping("/families/{id}")
    @PreAuthorize("hasAuthority('PERM_STUDENT_UPDATE')")
    public void updateFamily(
            @PathVariable long id,
            @Valid @RequestBody FamilyInput in) {

        service.updateFamily(id, in);
    }

    @PostMapping("/students/sibling-candidates")
    @PreAuthorize("hasAuthority('PERM_STUDENT_VIEW')")
    public List<SiblingCandidate> siblingCandidates(
            @Valid @RequestBody FamilyInput family) {

        return siblings.candidates(family);
    }
}

