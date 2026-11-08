
package com.school.api.security.audit;

import java.time.OffsetDateTime;

public record AuditResponse(
        long id,
        OffsetDateTime occurredAt,
        Integer userId,
        String action,
        String tableName,
        long rowId,
        String oldValues,
        String newValues
) {}


