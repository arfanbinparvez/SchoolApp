
package com.school.api.student.movement;

import com.school.api.security.audit.AuditService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class MovementService {

    private final MovementRepository repository;
    private final AuditService auditService;

    public MovementService(MovementRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    @Transactional
    public MovementView move(
            Integer enrollmentId,
            MovementRequest request
    ) {

        // Find the student's current active enrollment
        MovementRepository.EnrollmentForMovement current =
                repository.findActiveEnrollment(enrollmentId)
                        .orElseThrow(() ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Active enrollment not found"
                                )
                        );

        // Check destination class
        if (!repository.classExists(request.toClassId(), current.academicYearId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Destination class not found or inactive"
            );
        }

        // A movement must involve a different class
        if (current.classId().equals(request.toClassId())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Student must move to a different class or section"
            );
        }

        // Use supplied roll number or generate the next one
        Integer newRollNumber = request.toRollNumber();

        if (newRollNumber == null) {
            newRollNumber = repository.nextRollNumber(
                    request.toClassId(),
                    current.academicYearId()
            );
        }

        // Check duplicate roll number
        if (repository.rollNumberExists(
                request.toClassId(),
                current.academicYearId(),
                newRollNumber,
                enrollmentId
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Roll number already exists in destination class"
            );
        }

        // Update enrollment
        try {
            int updated = repository.updateEnrollment(
                    enrollmentId,
                    request.toClassId(),
                    newRollNumber
            );

            if (updated == 0) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Active enrollment not found"
                );
            }

        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Roll number conflicts with an existing enrollment"
            );
        }

        // Save movement history
        Integer movementId = repository.insertMovement(
                enrollmentId,
                current.academicYearId(),
                current.classId(),
                request.toClassId(),
                current.rollNumber(),
                newRollNumber,
                request
        );

        auditService.record(
                "INSERT",
                "enrollment_movement",
                movementId,
                null,
                "{\"enrollment_id\":" + enrollmentId + ",\"from_class_id\":" + current.classId() + ",\"to_class_id\":" + request.toClassId() + ",\"from_roll_number\":" + current.rollNumber() + ",\"to_roll_number\":" + newRollNumber + "}"
        );

        // Return saved movement details
        return repository.findMovement(movementId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.INTERNAL_SERVER_ERROR,
                                "Movement was saved but could not be retrieved"
                        )
                );
    }

    // View movement history
    public List<MovementView> history(Integer enrollmentId) {

        if (!repository.enrollmentExists(enrollmentId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Enrollment not found"
            );
        }

        return repository.findHistory(enrollmentId);
    }
}


