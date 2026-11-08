
package com.school.api.security.audit;

public record AuditRequest(
        String action,
        String tableName,
        Long rowId,
        Long userId,
        Integer limit,
        Integer offset
) {}


