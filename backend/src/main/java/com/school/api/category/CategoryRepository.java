package com.school.api.category;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class CategoryRepository{

    private final JdbcClient jdbc;

    public CategoryRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Get active categories
    public List<Category> findAll() {
        return jdbc.sql("""
                SELECT id, name, is_active AS "isActive"
                FROM category
                WHERE is_active = true
                ORDER BY name
                """)
                .query(Category.class)
                .list();
    }

    // Find a category by ID
    public Optional<Category> findById(long id) {
        return jdbc.sql("""
                SELECT id, name, is_active AS "isActive"
                FROM category
                WHERE id = :id
                """)
                .param("id", id)
                .query(Category.class)
                .optional();
    }

    // Create a category
    public long insert(String name) {
        return jdbc.sql("""
                INSERT INTO category (name)
                VALUES (:name)
                RETURNING id
                """)
                .param("name", name.trim())
                .query(Long.class)
                .single();
    }

    // Update an active category
    public int update(long id, String name) {
        return jdbc.sql("""
                UPDATE category
                SET name = :name
                WHERE id = :id AND is_active = true
                """)
                .param("name", name.trim())
                .param("id", id)
                .update();
    }

    // Deactivate instead of permanently deleting
    public int deactivate(long id) {
        return jdbc.sql("""
                UPDATE category
                SET is_active = false
                WHERE id = :id AND is_active = true
                """)
                .param("id", id)
                .update();
    }
}