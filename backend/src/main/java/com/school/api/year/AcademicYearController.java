
package com.school.api.year;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/years")
public class AcademicYearController {

    private final AcademicYearRepository repo;

    public AcademicYearController(AcademicYearRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    public List<AcademicYear> list() {
        return repo.findAll();
    }
    @GetMapping("/{id}")
    public AcademicYear getById(@PathVariable long id) {
    return repo.findById(id)
            .orElseThrow(() ->
                    new NotFoundException("Academic year not found"));
    }

    @GetMapping("/current")
    public AcademicYear current() {
        return repo.findCurrent()
                .orElseThrow(() ->
                        new NotFoundException(
                                "No current academic year is set"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AcademicYear create(
            @Valid @RequestBody AcademicYearRequest request) {

        checkDates(request);

        long id = repo.insert(request);

        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Created academic year not found"));
    }

    @PutMapping("/{id}")
    public AcademicYear update(
            @PathVariable long id,
            @Valid @RequestBody AcademicYearRequest request) {

        checkDates(request);

        if (repo.update(id, request) == 0) {
            throw new NotFoundException("Academic year not found");
        }

        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Updated academic year not found"));
    }

    @PostMapping("/{id}/make-current")
    public AcademicYear makeCurrent(@PathVariable long id) {
        if (repo.findById(id).isEmpty()) {
            throw new NotFoundException("Academic year not found");
        }

        repo.makeCurrent(id);

        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Academic year not found"));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        if (repo.delete(id) == 0) {
            throw new NotFoundException("Academic year not found");
        }
    }

    private void checkDates(AcademicYearRequest request) {
        if (!request.endDate().isAfter(request.startDate())) {
            throw new BadRequestException(
                    "End date must be after start date");
        }
    }
}
