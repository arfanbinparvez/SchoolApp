
package com.school.api.security.audit;

import com.school.api.security.auth.AuthPrincipal;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

@Service
public class AuditService {

    private static final Pattern TABLE_NAME_PATTERN =
            Pattern.compile("[a-z][a-z0-9_]{0,49}");

    private final AuditRepository repository;

    public AuditService(AuditRepository repository) {
        this.repository = repository;
    }

    // Get audit entries with optional filters
    public List<AuditResponse> findAll(AuditRequest request) {

        String action = request.action();

        if (action != null) {
            action = action.trim().toUpperCase();

            validateAction(action);
        }

        String tableName = request.tableName();

        if (tableName != null) {
            tableName = tableName.trim();
            validateTableName(tableName);
        }

        int limit = request.limit() == null
                ? 50
                : Math.max(1, Math.min(request.limit(), 200));

        int offset = request.offset() == null
                ? 0
                : Math.max(0, request.offset());

        AuditRequest filters = new AuditRequest(
                action,
                tableName,
                request.rowId(),
                request.userId(),
                limit,
                offset
        );

        return repository.findAll(filters);
    }

    // Find one audit entry
    public Optional<AuditResponse> findById(long id) {

        if (id <= 0) {
            throw new IllegalArgumentException(
                    "Audit ID must be greater than zero"
            );
        }

        return repository.findById(id);
    }

    // Find the history of one database record
    public List<AuditResponse> findByTableAndRow(
            String tableName,
            long rowId) {

        validateTableName(tableName);

        if (rowId <= 0) {
            throw new IllegalArgumentException(
                    "Record ID must be greater than zero"
            );
        }

        return repository.findByTableAndRow(
                tableName,
                rowId
        );
    }

    // Record a database change.
    // This method is called internally by other services.
    @Transactional
    public long record(
            String action,
            String tableName,
            long rowId,
            String oldValues,
            String newValues) {

        action = action.trim().toUpperCase();
        tableName = tableName.trim();

        validateAction(action);
        validateTableName(tableName);

        if (rowId <= 0) {
            throw new IllegalArgumentException(
                    "Record ID must be greater than zero"
            );
        }

        Integer userId = getCurrentUserId();

        return repository.insert(
                userId,
                action,
                tableName,
                rowId,
                oldValues,
                newValues
        );
    }

    // Get the logged-in user's database ID
    private Integer getCurrentUserId() {

        Authentication authentication =
                SecurityContextHolder.getContext()
                        .getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()) {
            return null;
        }

        Object principal = authentication.getPrincipal();

        if (principal instanceof AuthPrincipal authPrincipal) {
            return Math.toIntExact(authPrincipal.id());
        }

        return null;
    }

    private void validateAction(String action) {

        if (!List.of("INSERT", "UPDATE", "DELETE")
                .contains(action)) {

            throw new IllegalArgumentException(
                    "Invalid audit action"
            );
        }
    }

    private void validateTableName(String tableName) {

        if (tableName == null
                || !TABLE_NAME_PATTERN.matcher(tableName).matches()) {

            throw new IllegalArgumentException(
                    "Invalid table name"
            );
        }
    }
}


