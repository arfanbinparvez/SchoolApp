
package com.school.api.student.movement;

import java.time.LocalDate;

public record MovementView(
        Integer id,
        Integer enrollmentId,
        Integer studentId,
        String studentName,

        Integer fromClassId,
        String fromClass,
        Integer toClassId,
        String toClass,

        Integer fromRollNumber,
        Integer toRollNumber,

        LocalDate movementDate,
        String reason,
        String remarks
) {}


