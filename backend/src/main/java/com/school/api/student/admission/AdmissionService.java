package com.school.api.student.admission;

import com.school.api.student.StudentService;
import com.school.api.student.enrollment.EnrollmentService;
import com.school.api.student.enrollment.EnrollmentRequest;
import com.school.api.student.enrollment.EnrollmentUpdate;
import com.school.api.student.enrollment.EnrollmentView;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdmissionService {

    private final StudentService students;
    private final EnrollmentService enrollments;

    public AdmissionService(
            StudentService students,
            EnrollmentService enrollments) {

        this.students = students;
        this.enrollments = enrollments;
    }

    @Transactional
    public AdmissionResult admit(AdmissionRequest request) {

        boolean isNewStudent = request.newStudent() != null;
        boolean isMovement = request.movementAdmissionNumber() != null;

        // Exactly one student option must be provided.
        if (isNewStudent == isMovement) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Provide either newStudent details or movementAdmissionNumber"
            );
        }

        Integer studentId;

        if (isNewStudent) {

            // Create the student and family.
            long createdStudentId =
                    students.create(request.newStudent());

            studentId = Math.toIntExact(createdStudentId);

        } else {

            // Move an existing student internally: resolve admission number to student ID.
            String admissionNumber = request.movementAdmissionNumber();
            if (admissionNumber == null || admissionNumber.isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Admission number is required for internal movement"
                );
            }

            Integer resolvedStudentId = students.findStudentIdByAdmissionNumber(admissionNumber.trim());
            if (resolvedStudentId == null) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Student not found"
                );
            }
            studentId = resolvedStudentId;
        }

        EnrollmentView enrollment;

        if (isMovement) {

            // Update the student's existing enrollment in the selected academic year
            // instead of inserting a duplicate one.
            Integer enrollmentId = enrollments.findEnrollmentId(studentId, request.academicYearId());
            if (enrollmentId == null) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Student is not enrolled in this academic year"
                );
            }

            if (request.movementType() == null || request.movementType().isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Movement type is required for internal movement"
                );
            }

            EnrollmentUpdate updateRequest = new EnrollmentUpdate(
                    request.rollNumber(),
                    request.concessionAmount(),
                    request.concessionReason(),
                    request.concessionFrequency(),
                    request.classId(),
                    request.academicYearId(),
                    request.movementType(),
                    request.movementNote()
            );

            enrollment = enrollments.update(enrollmentId, updateRequest);

        } else {

            // Create enrollment for a new student.
            EnrollmentRequest enrollmentRequest =
                    new EnrollmentRequest(
                            studentId,
                            request.classId(),
                            request.academicYearId(),
                            request.rollNumber(),
                            request.concessionAmount(),
                            request.concessionReason(),
                            request.concessionFrequency()
                    );

            enrollment = enrollments.enroll(enrollmentRequest);
        }

        return new AdmissionResult(
                studentId,
                isNewStudent,
                enrollment
        );
    }
}

