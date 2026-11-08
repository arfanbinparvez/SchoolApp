
package com.school.api.academic.year;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/years")
public class AcademicYearController {

    private final AcademicYearRepository repo;
    private final AcademicYearRolloverService rolloverService;
    private final AuditService auditService;

    public AcademicYearController(
            AcademicYearRepository repo,
            AcademicYearRolloverService rolloverService,
            AuditService auditService) {
        this.repo = repo;
        this.rolloverService = rolloverService;
        this.auditService = auditService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    public List<AcademicYear> list() {
        return repo.findAll();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    public AcademicYear getById(@PathVariable long id) {
        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException("Academic year not found"));
    }

    @GetMapping("/current")
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    public AcademicYear current() {
        return repo.findCurrent()
                .orElseThrow(() ->
                        new NotFoundException(
                                "No current academic year is set"));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public AcademicYear create(
            @Valid @RequestBody AcademicYearRequest request) {

        checkDates(request, null);

        long id = repo.insert(request);

        auditService.record(
                "INSERT",
                "academic_year",
                id,
                null,
                "{\"name\":\"" + jsonString(request.name()) + "\",\"start_date\":\"" + request.startDate() + "\",\"end_date\":\"" + request.endDate() + "\"}"
        );

        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Created academic year not found"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    public AcademicYear update(
            @PathVariable long id,
            @Valid @RequestBody AcademicYearRequest request) {

        checkDates(request, id);

        AcademicYear existing = repo.findById(id)
                .orElseThrow(() -> new NotFoundException("Academic year not found"));

        if (repo.update(id, request) == 0) {
            throw new NotFoundException("Academic year not found");
        }

        auditService.record(
                "UPDATE",
                "academic_year",
                id,
                "{\"name\":\"" + jsonString(existing.name()) + "\",\"start_date\":\"" + existing.startDate() + "\",\"end_date\":\"" + existing.endDate() + "\"}",
                "{\"name\":\"" + jsonString(request.name()) + "\",\"start_date\":\"" + request.startDate() + "\",\"end_date\":\"" + request.endDate() + "\"}"
        );

        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Updated academic year not found"));
    }

    @PostMapping("/{id}/make-current")
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    public AcademicYear makeCurrent(@PathVariable long id) {
        AcademicYear existing = repo.findById(id)
                .orElseThrow(() -> new NotFoundException("Academic year not found"));

        repo.makeCurrent(id);

        auditService.record(
                "UPDATE",
                "academic_year",
                id,
                "{\"name\":\"" + jsonString(existing.name()) + "\",\"is_current\":" + existing.isCurrent() + "}",
                "{\"name\":\"" + jsonString(existing.name()) + "\",\"is_current\":true}"
        );

        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Academic year not found"));
    }

    @GetMapping("/{id}/rollover-preview")
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    public AcademicYearRolloverResult rolloverPreview(
            @PathVariable long id,
            @RequestParam long targetYearId) {

        return rolloverService.preview(id, targetYearId);
    }

    @PostMapping("/{id}/rollover")
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    public AcademicYearRolloverResult rollover(
            @PathVariable long id,
            @RequestBody AcademicYearRolloverRequest request) {

        return rolloverService.rollover(id, request.targetYearId());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_ACADEMIC_YEAR_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        AcademicYear existing = repo.findById(id)
                .orElseThrow(() -> new NotFoundException("Academic year not found"));

        if (existing.isCurrent()) {
            throw new BadRequestException("The current academic year cannot be deleted");
        }
        if (repo.hasEnrollments(id)) {
            throw new BadRequestException("Academic year cannot be deleted because it has student enrollments");
        }

        if (repo.delete(id) == 0) {
            throw new NotFoundException("Academic year not found");
        }

        auditService.record(
                "DELETE",
                "academic_year",
                id,
                "{\"name\":\"" + jsonString(existing.name()) + "\",\"start_date\":\"" + existing.startDate() + "\",\"end_date\":\"" + existing.endDate() + "\"}",
                null
        );
    }

    private void checkDates(AcademicYearRequest request, Long excludingId) {
        if (!request.endDate().isAfter(request.startDate())) {
            throw new BadRequestException(
                    "End date must be after start date");
        }
        if (repo.nameExists(request.name(), excludingId)) {
            throw new BadRequestException("An academic year with this name already exists");
        }
        if (repo.datesOverlap(request.startDate(), request.endDate(), excludingId)) {
            throw new BadRequestException("Academic year dates cannot overlap another academic year");
        }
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


