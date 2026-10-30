package com.school.api.admission;

import com.school.api.student.StudentService;
import com.school.api.enrollment.EnrollmentService;
import com.school.api.enrollment.EnrollmentRequest;
import com.school.api.enrollment.EnrollmentView;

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
        boolean isExistingStudent = request.existingStudentId() != null;

        // Exactly one student option must be provided.
        if (isNewStudent == isExistingStudent) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Provide either newStudent details or existingStudentId"
            );
        }

        Integer studentId;

        if (isNewStudent) {

            // Create the student and family.
            long createdStudentId =
                    students.create(request.newStudent());

            studentId = Math.toIntExact(createdStudentId);

        } else {

            // Use an existing student.
            studentId = request.existingStudentId();
        }

        // Create enrollment.
        EnrollmentRequest enrollmentRequest =
                new EnrollmentRequest(
                        studentId,
                        request.classId(),
                        request.academicYearId(),
                        request.rollNumber(),
                        request.concessionAmount(),
                        request.concessionReason()
                );

        EnrollmentView enrollment =
                enrollments.enroll(enrollmentRequest);

        return new AdmissionResult(
                studentId,
                isNewStudent,
                enrollment
        );
    }
}