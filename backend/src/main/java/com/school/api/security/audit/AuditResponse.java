
package com.school.api.security.audit;

import java.time.OffsetDateTime;

public record AuditResponse(
        long id,
        OffsetDateTime occurredAt,
        Integer userId,
        String userName,
        String action,
        String tableName,
        long rowId,
        String oldValues,
        String newValues,
        String recordLabel
) {
    public AuditResponse withRecordLabel(String label) {
        return new AuditResponse(
                id, occurredAt, userId, userName, action,
                tableName, rowId, oldValues, newValues, label);
    }
}
