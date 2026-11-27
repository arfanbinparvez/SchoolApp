
package com.school.api.student.promotion;

import java.time.LocalDate;
import java.util.List;

public record PromotionResponse(
        Integer sourceAcademicYearId,
        String sourceAcademicYear,
        Integer destinationAcademicYearId,
        String destinationAcademicYear,
        LocalDate graduationDate,

        int totalSourceStudents,
        int toPromote,
        int toGraduate,
        int excluded,
        int manualAssignmentRequired,
        int alreadyEnrolled,

        boolean remindToDefineClassStructures,

        boolean readyToConfirm,
        List<StudentDecision> students
) {
    public record StudentDecision(
            Integer sourceEnrollmentId,
            Integer studentId,
            String studentName,
            String admissionNumber,

            Integer sourceClassId,
            String sourceGrade,
            String sourceSection,
            Integer previousRollNumber,

            Integer destinationClassId,
            String destinationGrade,
            String destinationSection,

            String decision,
            String message
    ) {}
}


