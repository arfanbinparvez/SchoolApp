
package com.school.api.security.audit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.school.api.security.auth.AuthPrincipal;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class AuditService {

    private static final Pattern TABLE_NAME_PATTERN =
            Pattern.compile("[a-z][a-z0-9_]{0,49}");

    private final AuditRepository repository;
    private final ObjectMapper objectMapper = new ObjectMapper();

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

        return enrichWithRecordLabels(repository.findAll(filters));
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

    // Resolve human-readable record labels (student names, class names, etc.)
    private List<AuditResponse> enrichWithRecordLabels(List<AuditResponse> entries) {
        if (entries.isEmpty()) {
            return entries;
        }

        Map<Long, ObjectNode> valuesByEntry = new HashMap<>();
        Set<Long> studentIds = new HashSet<>();
        Set<Long> enrollmentIds = new HashSet<>();
        Set<Long> classIds = new HashSet<>();
        Set<Long> yearIds = new HashSet<>();
        Set<Long> feeKindIds = new HashSet<>();
        Set<Long> routeIds = new HashSet<>();

        for (AuditResponse entry : entries) {
            ObjectNode values = mergedValues(entry);
            valuesByEntry.put(entry.id(), values);

            Long studentId = longValue(values, "student_id");
            Long enrollmentId = longValue(values, "enrollment_id");
            Long classId = longValue(values, "class_id");
            Long yearId = longValue(values, "academic_year_id");
            Long feeKindId = longValue(values, "fee_kind_id");
            Long routeId = longValue(values, "route_id");

            // Fall back to the audited row itself for simple lookup tables
            if (studentId == null && "student".equals(entry.tableName())) studentId = entry.rowId();
            if (classId == null && "class".equals(entry.tableName())) classId = entry.rowId();
            if (yearId == null && "academic_year".equals(entry.tableName())) yearId = entry.rowId();
            if (feeKindId == null && "fee_kind".equals(entry.tableName())) feeKindId = entry.rowId();
            if (routeId == null && ("route".equals(entry.tableName()) || "route_fare".equals(entry.tableName()))) routeId = entry.rowId();

            if (studentId != null) studentIds.add(studentId);
            if (enrollmentId != null) enrollmentIds.add(enrollmentId);
            if (classId != null) classIds.add(classId);
            if (yearId != null) yearIds.add(yearId);
            if (feeKindId != null) feeKindIds.add(feeKindId);
            if (routeId != null) routeIds.add(routeId);
        }

        Map<Long, String> studentNames = repository.findIdNames("student", studentIds);
        Map<Long, String> enrollmentLabels = repository.findEnrollmentLabels(enrollmentIds);
        Map<Long, String> classLabels = repository.findClassLabels(classIds);
        Map<Long, String> yearNames = repository.findIdNames("academic_year", yearIds);
        Map<Long, String> feeKindNames = repository.findIdNames("fee_kind", feeKindIds);
        Map<Long, String> routeNames = repository.findIdNames("route", routeIds);

        return entries.stream()
                .map(entry -> entry.withRecordLabel(
                        resolveLabel(entry, valuesByEntry.get(entry.id()),
                                studentNames, enrollmentLabels, classLabels,
                                yearNames, feeKindNames, routeNames)))
                .toList();
    }

    private String resolveLabel(
            AuditResponse entry,
            ObjectNode values,
            Map<Long, String> studentNames,
            Map<Long, String> enrollmentLabels,
            Map<Long, String> classLabels,
            Map<Long, String> yearNames,
            Map<Long, String> feeKindNames,
            Map<Long, String> routeNames) {

        Long enrollmentId = values == null ? null : longValue(values, "enrollment_id");
        if (enrollmentId != null) {
            String label = enrollmentLabels.get(enrollmentId);
            if (label != null) return label;
        }

        Long studentId = values == null ? null : longValue(values, "student_id");
        if (studentId == null && "student".equals(entry.tableName())) studentId = entry.rowId();
        if (studentId != null) {
            String name = studentNames.get(studentId);
            if (name != null) {
                StringBuilder label = new StringBuilder(name);
                Long classId = longValue(values, "class_id");
                Long yearId = longValue(values, "academic_year_id");
                if (classId != null && classLabels.containsKey(classId)) {
                    label.append(", ").append(classLabels.get(classId));
                } else if (yearId != null && yearNames.containsKey(yearId)) {
                    label.append(", ").append(yearNames.get(yearId));
                }
                return label.toString();
            }
        }

        if (values == null) return null;

        Long classId = longValue(values, "class_id");
        if (classId == null && "class".equals(entry.tableName())) classId = entry.rowId();
        if (classId != null && classLabels.containsKey(classId)) return classLabels.get(classId);

        Long yearId = longValue(values, "academic_year_id");
        if (yearId == null && "academic_year".equals(entry.tableName())) yearId = entry.rowId();
        if (yearId != null && yearNames.containsKey(yearId)) return yearNames.get(yearId);

        Long feeKindId = longValue(values, "fee_kind_id");
        if (feeKindId == null && "fee_kind".equals(entry.tableName())) feeKindId = entry.rowId();
        if (feeKindId != null && feeKindNames.containsKey(feeKindId)) return feeKindNames.get(feeKindId);

        Long routeId = longValue(values, "route_id");
        if (routeId == null && ("route".equals(entry.tableName()) || "route_fare".equals(entry.tableName()))) routeId = entry.rowId();
        if (routeId != null && routeNames.containsKey(routeId)) return routeNames.get(routeId);

        return null;
    }

    private ObjectNode mergedValues(AuditResponse entry) {
        ObjectNode merged = objectMapper.createObjectNode();
        mergeJson(merged, entry.oldValues());
        mergeJson(merged, entry.newValues());
        return merged;
    }

    private void mergeJson(ObjectNode target, String raw) {
        if (raw == null || raw.isBlank()) return;
        try {
            JsonNode node = objectMapper.readTree(raw);
            if (node instanceof ObjectNode object) {
                target.setAll(object);
            }
        } catch (Exception ignored) {
        }
    }

    private Long longValue(ObjectNode node, String key) {
        JsonNode value = node.get(key);
        if (value == null || !value.isNumber()) return null;
        return value.asLong();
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


