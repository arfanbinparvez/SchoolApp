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

    // List all discontinued enrollments (with optional dues filter)
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public List<DiscontinuationRepository.DiscontinuationListItem> listAllDiscontinued(
            @RequestParam(required = false) Boolean duesCleared) {

        return service.listAllDiscontinued(duesCleared);
    }
}
