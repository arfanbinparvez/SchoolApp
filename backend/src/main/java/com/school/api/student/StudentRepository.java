
package com.school.api.student;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class StudentRepository {

    private final JdbcClient jdbc;

    public StudentRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<StudentRow> findRow(long id) {
        return jdbc.sql("""
                SELECT s.id,
                       s.family_id AS "familyId",
                       s.admission_number AS "admissionNumber",
                       s.name,
                       s.aadhaar_number AS "aadhaarNumber",
                       s.aadhaar_shila_number AS "aadhaarShilaNumber",
                       s.pen_number AS "penNumber",
                       s.gender,
                       s.date_of_birth AS "dateOfBirth",
                       s.category,
                       s.religion,
                       s.email,
                       s.date_of_admission AS "dateOfAdmission",
                       s.remarks
                FROM student s
                WHERE s.id = :id
                """)
                .param("id", id)
                .query(StudentRow.class)
                .optional();
    }

    public long insert(long familyId, StudentInput s) {
        Map<String, Object> p = params(s);
        p.put("familyId", familyId);

        return jdbc.sql("""
                INSERT INTO student (
                    family_id, category, admission_number, name,
                    aadhaar_number, aadhaar_shila_number, pen_number,
                    gender, date_of_birth, religion, email,
                    date_of_admission, remarks
                )
                VALUES (
                    :familyId, :category, :admissionNumber, :name,
                    :aadhaarNumber, :aadhaarShilaNumber, :penNumber,
                    :gender, :dateOfBirth, :religion, :email,
                    :dateOfAdmission, :remarks
                )
                RETURNING id
                """)
                .params(p)
                .query(Long.class)
                .single();
    }

    public int update(long id, StudentInput s) {
        Map<String, Object> p = params(s);
        p.put("id", id);

        return jdbc.sql("""
                UPDATE student
                SET category = :category,
                    admission_number = :admissionNumber,
                    name = :name,
                    aadhaar_number = :aadhaarNumber,
                    aadhaar_shila_number = :aadhaarShilaNumber,
                    pen_number= :penNumber,
                    gender = :gender,
                    date_of_birth = :dateOfBirth,
                    religion = :religion,
                    email = :email,
                    date_of_admission = :dateOfAdmission,
                    remarks = :remarks
                WHERE id = :id
                """)
                .params(p)
                .update();
    }

    public List<SiblingView> findSiblings(long studentId) {
        return jdbc.sql("""
                SELECT o.id,
                       o.admission_number AS "admissionNumber",
                       o.name
                FROM student s
                JOIN student o
                  ON o.family_id = s.family_id
                 AND o.id <> s.id
                WHERE s.id = :id
                ORDER BY o.id
                """)
                .param("id", studentId)
                .query(SiblingView.class)
                .list();
    }

    public List<SiblingView> findByFamily(long familyId) {
        return jdbc.sql("""
                SELECT id,
                       admission_number AS "admissionNumber",
                       name
                FROM student
                WHERE family_id = :familyId
                ORDER BY id
                """)
                .param("familyId", familyId)
                .query(SiblingView.class)
                .list();
    }

    public List<StudentListItem> search(
            String q, Long classId, long yearId, int limit, int offset) {
        return search(q, classId, yearId, null, null, null, null, null, limit, offset, false);
    }

    public List<StudentListItem> search(
            String q, Long classId, long yearId, String name, String admissionNumber,
            int limit, int offset) {
        return search(q, classId, yearId, null, null, name, admissionNumber, null, limit, offset, false);
    }

    public List<StudentListItem> search(
            String q, Long classId, Long yearId, String grade, String section,
            String name, String admissionNumber,
            String fatherName, int limit, int offset, boolean includeDiscontinued) {

        StringBuilder sql = new StringBuilder("""
                SELECT id,
                       admission_number AS "admissionNumber",
                       name,
                       concat_ws(' - ', grade, section) AS "className",
                       father_name AS "fatherName",
                       contact_number AS "contactNumber",
                       has_siblings AS "hasSiblings"
                FROM (
                        SELECT s.id,
                               s.admission_number,
                               s.name,
                               c.grade,
                               c.section,
                               f.father_name,
                               f.contact_number,
                               EXISTS (
                                   SELECT 1
                                   FROM student o
                                   WHERE o.family_id = s.family_id
                                     AND o.id <> s.id
                               ) AS has_siblings,
                               ROW_NUMBER() OVER (PARTITION BY s.id ORDER BY e.id DESC) AS rn
                        FROM student s
                        JOIN family f ON f.id = s.family_id
                        JOIN enrollment e
                          ON e.student_id = s.id
                        JOIN class c ON c.id = e.class_id
                        WHERE 1 = 1
                """);

        // Restrict to a specific academic year only when one is provided.
        // When searching discontinued / pass-out students across all sessions
        // (includeDiscontinued=true with no year), search every academic year.
        if (yearId != null) {
            sql.append(" AND e.academic_year_id = :yearId ");
        }

        if (grade != null && !grade.isBlank()) {
            sql.append(" AND c.grade = :grade ");
        }

        if (section != null && !section.isBlank()) {
            sql.append(" AND c.section = :section ");
        }

        // By default only active, non-discontinued enrollments are searchable.
        // When includeDiscontinued is true (fee collection for pass-out students),
        // those filters are dropped so discontinued / pass-out students appear too.
        if (!includeDiscontinued) {
            sql.append("""
                    AND e.status = 'ACTIVE'
                    AND NOT EXISTS (
                        SELECT 1
                        FROM enrollment_discontinuation d
                        WHERE d.enrollment_id = e.id
                    )
                    """);
        }

        Map<String, Object> p = new HashMap<>();
        if (yearId != null) {
            p.put("yearId", yearId);
        }

        if (grade != null && !grade.isBlank()) {
            p.put("grade", grade.trim());
        }

        if (section != null && !section.isBlank()) {
            p.put("section", section.trim());
        }

        if (q != null && !q.isBlank()) {
            sql.append("""
                     AND (
                         s.name ILIKE :pat
                         OR s.admission_number ILIKE :pat
                         OR f.contact_number LIKE :pat
                         OR s.aadhaar_number ILIKE :pat
                         OR s.pen_number ILIKE :pat
                          OR f.mother_name ILIKE :pat
                         OR f.father_name ILIKE :pat
                         OR f.address ILIKE :pat
                     )
                    """);
            p.put("pat", "%" + q.trim() + "%");
        }

        if (name != null && !name.isBlank()) {
            sql.append(" AND s.name ILIKE :namePattern");
            p.put("namePattern", "%" + name.trim() + "%");
        }

        if (admissionNumber != null && !admissionNumber.isBlank()) {
            sql.append(" AND s.admission_number ILIKE :admissionPattern");
            p.put("admissionPattern", "%" + admissionNumber.trim() + "%");
        }

        if (fatherName != null && !fatherName.isBlank()) {
            sql.append(" AND f.father_name ILIKE :fatherNamePattern");
            p.put("fatherNamePattern", "%" + fatherName.trim() + "%");
        }

        if (classId != null) {
            sql.append(" AND e.class_id = :classId");
            p.put("classId", classId);
        }

        sql.append("""
                ) sub
                WHERE rn = 1
                ORDER BY name, id LIMIT :limit OFFSET :offset
                """);

        p.put("limit", limit);
        p.put("offset", offset);

        return jdbc.sql(sql.toString())
                .params(p)
                .query(StudentListItem.class)
                .list();
    }

    public long countActive(long yearId) {
        return jdbc.sql("""
                SELECT COUNT(DISTINCT s.id)
                FROM student s
                JOIN enrollment e
                  ON e.student_id = s.id
                 AND e.academic_year_id = :yearId
                 AND e.status = 'ACTIVE'
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM enrollment_discontinuation d
                    WHERE d.enrollment_id = e.id
                )
                """)
                .param("yearId", yearId)
                .query(Long.class)
                .single();
    }

    // Find student ID by admission number
    public Integer findStudentIdByAdmissionNumber(String admissionNumber) {

        return jdbc.sql("""
                SELECT id
                FROM student
                WHERE admission_number = :admissionNumber
                """)
                .param("admissionNumber", admissionNumber)
                .query(Integer.class)
                .optional()
                .orElse(null);
    }

    private Map<String, Object> params(StudentInput s) {
        Map<String, Object> p = new HashMap<>();

        p.put("category", s.category());
        p.put("admissionNumber", s.admissionNumber().trim());
        p.put("name", s.name().trim());
        p.put("aadhaarNumber", s.aadhaarNumber());
        p.put("aadhaarShilaNumber", s.aadhaarShilaNumber());
        p.put("penNumber", s.penNumber());
        p.put("gender", s.gender());
        p.put("dateOfBirth", s.dateOfBirth());
        p.put("religion", s.religion());
        p.put("email", s.email());
        p.put("dateOfAdmission", s.dateOfAdmission());
        p.put("remarks", s.remarks());

        return p;
    }
}
