
package com.school.api.student.notes;

import java.time.Instant;

public record NoteView(
        Integer id,
        Integer studentId,
        String note,
        Integer createdBy,
        String createdByName,
        Instant createdAt,
        Instant updatedAt
) {}
