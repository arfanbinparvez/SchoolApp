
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
                       s.category_id AS "categoryId",
                       c.name AS "categoryName",
                       s.religion,
                       s.email,
                       s.date_of_admission AS "dateOfAdmission",
                       s.remarks
                FROM student s
                JOIN category c ON c.id = s.category_id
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
                    family_id, category_id, admission_number, name,
                    aadhaar_number, aadhaar_shila_number, pen_number,
                    gender, date_of_birth, religion, email,
                    date_of_admission, remarks
                )
                VALUES (
                    :familyId, :categoryId, :admissionNumber, :name,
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
                SET category_id = :categoryId,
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

        StringBuilder sql = new StringBuilder("""
                SELECT s.id,
                       s.admission_number AS "admissionNumber",
                       s.name,
                       concat_ws(' - ', c.grade, c.section) AS "className",
                       f.father_name AS "fatherName",
                       f.contact_number AS "contactNumber",
                       EXISTS (
                           SELECT 1
                           FROM student o
                           WHERE o.family_id = s.family_id
                             AND o.id <> s.id
                       ) AS "hasSiblings"
                FROM student s
                JOIN family f ON f.id = s.family_id
                LEFT JOIN enrollment e
                  ON e.student_id = s.id
                 AND e.academic_year_id = :yearId
                LEFT JOIN class c ON c.id = e.class_id
                WHERE 1 = 1
                """);

        Map<String, Object> p = new HashMap<>();
        p.put("yearId", yearId);

        if (q != null && !q.isBlank()) {
            sql.append("""
                     AND (
                         s.name ILIKE :pat
                         OR s.admission_number ILIKE :pat
                         OR f.contact_number LIKE :pat
                     )
                    """);
            p.put("pat", "%" + q.trim() + "%");
        }

        if (classId != null) {
            sql.append(" AND e.class_id = :classId");
            p.put("classId", classId);
        }

        sql.append(" ORDER BY s.name, s.id LIMIT :limit OFFSET :offset");

        p.put("limit", limit);
        p.put("offset", offset);

        return jdbc.sql(sql.toString())
                .params(p)
                .query(StudentListItem.class)
                .list();
    }

    private Map<String, Object> params(StudentInput s) {
        Map<String, Object> p = new HashMap<>();

        p.put("categoryId", s.categoryId());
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
