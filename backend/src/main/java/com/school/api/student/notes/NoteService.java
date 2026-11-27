
package com.school.api.student.notes;

import com.school.api.security.audit.AuditService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class NoteService {

    private final NoteRepository repository;
    private final AuditService auditService;

    public NoteService(NoteRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    // List all notes for a student
    @Transactional(readOnly = true)
    public List<NoteView> listNotes(Integer studentId) {
        if (!repository.studentExists(studentId)) {
            throw new ResponseStatusException(NOT_FOUND, "Student not found");
        }
        return repository.findAllByStudent(studentId);
    }

    // Add a note to a student
    @Transactional
    public NoteView createNote(
            Integer studentId,
            NoteRequest request,
            Integer createdBy
    ) {
        if (!repository.studentExists(studentId)) {
            throw new ResponseStatusException(NOT_FOUND, "Student not found");
        }

        Integer noteId = repository.insert(studentId, request.note(), createdBy);

        auditService.record(
                "INSERT",
                "student_notes",
                noteId,
                null,
                "{\"student_id\":" + studentId + ",\"note\":" + json(request.note()) + "}"
        );

        return repository.findById(noteId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                                "Note was saved but could not be retrieved"
                        )
                );
    }

    // Edit an existing note (must belong to the given student)
    @Transactional
    public NoteView updateNote(
            Integer studentId,
            Integer noteId,
            NoteRequest request
    ) {
        NoteView existing = repository.findById(noteId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Note not found"));

        if (!existing.studentId().equals(studentId)) {
            throw new ResponseStatusException(BAD_REQUEST, "Note does not belong to this student");
        }

        String oldValues = "{\"note\":" + json(existing.note()) + "}";

        int updated = repository.update(noteId, request.note());
        if (updated == 0) {
            throw new ResponseStatusException(NOT_FOUND, "Note not found");
        }

        auditService.record(
                "UPDATE",
                "student_notes",
                noteId,
                oldValues,
                "{\"note\":" + json(request.note()) + "}"
        );

        return repository.findById(noteId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                                "Note was updated but could not be retrieved"
                        )
                );
    }

    // Delete a note (must belong to the given student)
    @Transactional
    public void deleteNote(Integer studentId, Integer noteId) {
        NoteView existing = repository.findById(noteId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Note not found"));

        if (!existing.studentId().equals(studentId)) {
            throw new ResponseStatusException(BAD_REQUEST, "Note does not belong to this student");
        }

        int deleted = repository.delete(noteId);
        if (deleted == 0) {
            throw new ResponseStatusException(NOT_FOUND, "Note not found");
        }

        auditService.record(
                "DELETE",
                "student_notes",
                noteId,
                "{\"note\":" + json(existing.note()) + "}",
                null
        );
    }

    private String json(String value) {
        if (value == null) return "\"\"";
        StringBuilder sb = new StringBuilder();
        sb.append('"');
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\b': sb.append("\\b"); break;
                case '\f': sb.append("\\f"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
            }
        }
        sb.append('"');
        return sb.toString();
    }
}
