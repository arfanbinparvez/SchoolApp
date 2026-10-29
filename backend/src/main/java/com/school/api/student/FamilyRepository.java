
package com.school.api.student;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Repository
public class FamilyRepository {

    static final String SELECT = """
            SELECT id,
                   father_name AS "fatherName",
                   mother_name AS "motherName",
                   address,
                   contact_number AS "contactNumber",
                   alternate_contact_number AS "alternateContactNumber",
                   created_at AS "createdAt"
            FROM family
            """;

    private final JdbcClient jdbc;

    public FamilyRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Family> findById(long id) {
        return jdbc.sql(SELECT + " WHERE id = :id")
                .param("id", id)
                .query(Family.class)
                .optional();
    }

    public long insert(FamilyInput f) {
        return jdbc.sql("""
                INSERT INTO family (
                    father_name, mother_name, address,
                    contact_number, alternate_contact_number
                )
                VALUES (
                    :fatherName, :motherName, :address,
                    :contactNumber, :alternateContactNumber
                )
                RETURNING id
                """)
                .params(params(f))
                .query(Long.class)
                .single();
    }

    public int update(long id, FamilyInput f) {
        Map<String, Object> p = params(f);
        p.put("id", id);

        return jdbc.sql("""
                UPDATE family
                SET father_name = :fatherName,
                    mother_name = :motherName,
                    address = :address,
                    contact_number = :contactNumber,
                    alternate_contact_number = :alternateContactNumber
                WHERE id = :id
                """)
                .params(p)
                .update();
    }

    private Map<String, Object> params(FamilyInput f) {
        Map<String, Object> p = new HashMap<>();

        p.put("fatherName", f.fatherName().trim());
        p.put("motherName", f.motherName().trim());
        p.put("address", f.address().trim());
        p.put("contactNumber", f.contactNumber());
        p.put("alternateContactNumber", f.alternateContactNumber());

        return p;
    }
}
