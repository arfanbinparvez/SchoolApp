
package com.school.api.student;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.List;

@Repository
public class FamilyRepository {
    private static final String NORM =
        "lower(regexp_replace(trim(%s), '\\s+', ' ', 'g'))";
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

    public List<Family> findCandidates(FamilyInput f) {
        StringBuilder sql = new StringBuilder(SELECT + " where (%s = :father or %s = :mother)".formatted(
                NORM.formatted("father_name"),
                NORM.formatted("mother_name")
        ));

        Map<String, Object> params = new HashMap<>();
        params.put("father", norm(f.fatherName()));
        params.put("mother", norm(f.motherName()));

        String contact = f.contactNumber();
        String address = norm(f.address());

        if (contact != null && !contact.isBlank()) {
            sql.append(" and contact_number = :contact");
            params.put("contact", contact);
        }
        if (address != null && !address.isBlank()) {
            sql.append(" and %s = :address".formatted(NORM.formatted("address")));
            params.put("address", address);
        }

        sql.append(" order by id");

        return jdbc.sql(sql.toString())
                .params(params)
                .query(Family.class)
                .list();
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

    private static String norm(String s) {
    return s == null
            ? ""
            : s.trim().replaceAll("\\s+", " ").toLowerCase();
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


