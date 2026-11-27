
package com.school.api.student.notes;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class NoteRepository {

    private final JdbcClient jdbc;

    public NoteRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Verify the student exists before any note operation
    public boolean studentExists(Integer studentId) {
        return jdbc.sql("""
                SELECT id
                FROM student
                WHERE id = :id
                """)
                .param("id", studentId)
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    // List all notes for a student, newest first
    public List<NoteView> findAllByStudent(Integer studentId) {
        return jdbc.sql("""
                SELECT
                    n.id,
                    n.student_id,
                    n.note,
                    n.created_by,
                    u.full_name AS created_by_name,
                    n.created_at,
                    n.updated_at
                FROM student_notes n
                LEFT JOIN app_user u ON u.id = n.created_by
                WHERE n.student_id = :studentId
                ORDER BY n.created_at DESC, n.id DESC
                """)
                .param("studentId", studentId)
                .query((rs, rowNum) -> new NoteView(
                        rs.getInt("id"),
                        rs.getInt("student_id"),
                        rs.getString("note"),
                        rs.getObject("created_by", Integer.class),
                        rs.getString("created_by_name"),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getTimestamp("updated_at").toInstant()
                ))
                .list();
    }

    // Retrieve one note by id
    public Optional<NoteView> findById(Integer noteId) {
        return jdbc.sql("""
                SELECT
                    n.id,
                    n.student_id,
                    n.note,
                    n.created_by,
                    u.full_name AS created_by_name,
                    n.created_at,
                    n.updated_at
                FROM student_notes n
                LEFT JOIN app_user u ON u.id = n.created_by
                WHERE n.id = :id
                """)
                .param("id", noteId)
                .query((rs, rowNum) -> new NoteView(
                        rs.getInt("id"),
                        rs.getInt("student_id"),
                        rs.getString("note"),
                        rs.getObject("created_by", Integer.class),
                        rs.getString("created_by_name"),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getTimestamp("updated_at").toInstant()
                ))
                .optional();
    }

    // Insert a new note
    public Integer insert(
            Integer studentId,
            String note,
            Integer createdBy
    ) {
        return jdbc.sql("""
                INSERT INTO student_notes (student_id, note, created_by, created_at, updated_at)
                VALUES (:studentId, :note, :createdBy, now(), now())
                RETURNING id
                """)
                .param("studentId", studentId)
                .param("note", note)
                .param("createdBy", createdBy)
                .query(Integer.class)
                .single();
    }

    // Update the note text
    public int update(Integer noteId, String note) {
        return jdbc.sql("""
                UPDATE student_notes
                SET note = :note,
                    updated_at = now()
                WHERE id = :id
                """)
                .param("note", note)
                .param("id", noteId)
                .update();
    }

    // Delete a note
    public int delete(Integer noteId) {
        return jdbc.sql("""
                DELETE FROM student_notes
                WHERE id = :id
                """)
                .param("id", noteId)
                .update();
    }
}
