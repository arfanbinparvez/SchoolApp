
package com.school.api.student.notes;

import com.school.api.security.auth.AuthPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Validated
@RequestMapping("/api/students")
public class NoteController {

    private final NoteService service;

    public NoteController(NoteService service) {
        this.service = service;
    }

    // List all notes for a student
    @GetMapping("/{studentId}/notes")
    @PreAuthorize("hasAuthority('PERM_STUDENT_VIEW')")
    public List<NoteView> listNotes(
            @PathVariable @Positive Integer studentId
    ) {
        return service.listNotes(studentId);
    }

    // Add a note to a student
    @PostMapping("/{studentId}/notes")
    @PreAuthorize("hasAuthority('PERM_STUDENT_UPDATE')")
    @ResponseStatus(HttpStatus.CREATED)
    public NoteView createNote(
            @PathVariable @Positive Integer studentId,
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody NoteRequest request
    ) {
        return service.createNote(studentId, request, Math.toIntExact(principal.id()));
    }

    // Edit an existing note belonging to the student
    @PutMapping("/{studentId}/notes/{noteId}")
    @PreAuthorize("hasAuthority('PERM_STUDENT_UPDATE')")
    public NoteView updateNote(
            @PathVariable @Positive Integer studentId,
            @PathVariable @Positive Integer noteId,
            @Valid @RequestBody NoteRequest request
    ) {
        return service.updateNote(studentId, noteId, request);
    }

    // Delete a note belonging to the student
    @DeleteMapping("/{studentId}/notes/{noteId}")
    @PreAuthorize("hasAuthority('PERM_STUDENT_UPDATE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteNote(
            @PathVariable @Positive Integer studentId,
            @PathVariable @Positive Integer noteId
    ) {
        service.deleteNote(studentId, noteId);
    }
}
