package com.school.api.student.discontinuation;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/discontinued")
public class DiscontinuedListController {

    private final DiscontinuationService service;

    public DiscontinuedListController(
            DiscontinuationService service) {

        this.service = service;
    }

    // List discontinued enrollments with search, class / year / dues filters and pagination.
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public List<DiscontinuationRepository.DiscontinuationListItem> listAllDiscontinued(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) Long yearId,
            @RequestParam(required = false) String duesStatus,
            @RequestParam(defaultValue = "50") int limit,
            @RequestParam(defaultValue = "0") int offset) {

        return service.listAllDiscontinued(q, classId, yearId, duesStatus, limit, offset);
    }
}
