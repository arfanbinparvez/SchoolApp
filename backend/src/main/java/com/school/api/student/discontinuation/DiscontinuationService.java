
package com.school.api.student.discontinuation;

import com.school.api.academic.schoolclass.ClassRepository;
import com.school.api.academic.year.AcademicYearRepository;
import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;
import com.school.api.finance.FinanceService;
import com.school.api.security.audit.AuditService;
import com.school.api.transport.studentroute.StudentRouteEndRequest;
import com.school.api.transport.studentroute.StudentRouteResponse;
import com.school.api.transport.studentroute.StudentRouteService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class DiscontinuationService {

    private final DiscontinuationRepository repo;
    private final ClassRepository classRepository;
    private final AcademicYearRepository academicYearRepository;
    private final StudentRouteService studentRouteService;
    private final FinanceService financeService;
    private final AuditService auditService;

    public DiscontinuationService(
            DiscontinuationRepository repo,
            ClassRepository classRepository,
            AcademicYearRepository academicYearRepository,
            StudentRouteService studentRouteService,
            FinanceService financeService,
            AuditService auditService) {

        this.repo = repo;
        this.classRepository = classRepository;
        this.academicYearRepository = academicYearRepository;
        this.studentRouteService = studentRouteService;
        this.financeService = financeService;
        this.auditService = auditService;
    }

    // Discontinue enrollment and calculate dues through FinanceService
    @Transactional
    public DiscontinuationResponse discontinue(
            long enrollmentId,
            DiscontinuationRequest request) {

        // Lock enrollment to prevent concurrent discontinuation
        DiscontinuationRepository.EnrollmentState enrollment =
                repo.findEnrollmentForUpdate(enrollmentId)
                        .orElseThrow(() ->
                                new NotFoundException("Enrollment not found"));

        if (!"ACTIVE".equals(enrollment.status())) {
            throw new ConflictException(
                    "This enrollment is already discontinued");
        }

        LocalDate exitDate = request.discontinuationDate();

        // Calculate pending dues using the shared FinanceService (used when dues are NOT cleared)
        BigDecimal outstandingDues =
                financeService.calculateDues(
                        enrollmentId,
                        exitDate
                ).outstandingDues();

        // Determine dues state from user input
        boolean duesCleared = request.duesCleared();
        BigDecimal duesAmount = duesCleared
                ? BigDecimal.ZERO
                : outstandingDues;

        // End current route assignment, if one exists
        endCurrentRouteAssignment(enrollmentId, exitDate);

        // Create discontinuation record with dues tracking
        long discontinuationId = repo.insertDiscontinuation(
                enrollmentId,
                exitDate,
                request.reason().trim(),
                request.remarks(),
                duesCleared,
                duesAmount
        );
        auditService.record(
                "INSERT",
                "enrollment_discontinuation",
                discontinuationId,
                null,
                "{\"enrollment_id\":" + enrollmentId + ",\"discontinuation_date\":\"" + exitDate + "\",\"reason\":\"" + request.reason().trim().replace("\"", "\\\"") + "\",\"dues_cleared\":" + duesCleared + ",\"dues_amount\":" + duesAmount + "}"
        );

        // Update enrollment status
        if (repo.discontinueEnrollment(enrollmentId) == 0) {
            throw new ConflictException(
                    "Could not discontinue this enrollment");
        }

        // Determine dues status automatically from actual outstanding dues.
        // The "dues cleared at exit" checkbox only records what was collected at exit
        // (duesAmount); it does not override the real outstanding balance. If there are
        // still unpaid charges, the status stays PENDING regardless of the checkbox.
        boolean cleared = outstandingDues.signum() <= 0;
        String duesStatus = cleared ? "CLEARED" : "PENDING";

        LocalDate resolvedOn = cleared ? exitDate : null;

        // Save dues summary
        repo.insertFeeSummary(
                discontinuationId,
                outstandingDues,
                duesStatus,
                resolvedOn,
                request.remarks()
        );

        Long summaryId = repo.findByEnrollmentId(enrollmentId)
                .map(DiscontinuationResponse::id)
                .orElse(null);
        if (summaryId != null) {
            auditService.record(
                    "INSERT",
                    "discontinuation_fee_summary",
                    summaryId,
                    null,
                    "{\"discontinuation_id\":" + discontinuationId + ",\"outstanding_dues_at_exit\":" + outstandingDues + ",\"dues_status\":\"" + duesStatus + "\"}"
            );
        }

        return getByEnrollmentId(enrollmentId);
    }

    // Get discontinuation information
    @Transactional(readOnly = true)
    public DiscontinuationResponse getByEnrollmentId(
            long enrollmentId) {

        return repo.findByEnrollmentId(enrollmentId)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Discontinuation record not found"));
    }

    // List discontinued enrollments with optional search, class, year, dues-status filters and pagination.
    // duesStatus filters on the actual outstanding-balance status (CLEARED / PENDING), not the exit checkbox.
    @Transactional(readOnly = true)
    public List<DiscontinuationRepository.DiscontinuationListItem> listAllDiscontinued(
            String q,
            Long classId,
            Long yearId,
            String duesStatus,
            int limit,
            int offset) {

        int safeLimit = Math.max(1, Math.min(limit, 200));
        int safeOffset = Math.max(0, offset);
        return repo.listAllDiscontinued(q, classId, yearId, duesStatus, safeLimit, safeOffset);
    }

    // Reactivate a discontinued enrollment with explicit class placement
    @Transactional
    public void reactivate(long enrollmentId, ReactivateRequest request) {

        // Verify the enrollment exists and has a discontinuation record
        DiscontinuationRepository.EnrollmentState enrollment =
                repo.findEnrollmentForUpdate(enrollmentId)
                        .orElseThrow(() ->
                                new NotFoundException("Enrollment not found"));

        if (!repo.hasDiscontinuationRecord(enrollmentId)) {
            throw new ConflictException(
                    "This enrollment is not discontinued");
        }

        int classId = request.classId();
        int academicYearId = request.academicYearId();
        int rollNumber = request.rollNumber();

        // The academic year must exist
        if (!academicYearRepository.findById(academicYearId).isPresent()) {
            throw new ConflictException(
                    "Selected academic year does not exist");
        }

        // The class must belong to the selected academic year
        var schoolClass = classRepository.findById(classId);
        if (schoolClass.isEmpty()
                || !schoolClass.get().academicYearId().equals(academicYearId)) {
            throw new ConflictException(
                    "Selected class does not belong to the selected academic year");
        }

        // Roll number must be unique within the class + academic year (excluding this enrollment)
        if (repo.rollNumberTakenInClassYear(enrollmentId, classId, academicYearId, rollNumber)) {
            throw new ConflictException(
                    "Roll number " + rollNumber + " is already in use in this class");
        }

        // Student must not already have an ACTIVE enrollment in the target year
        if (repo.hasActiveEnrollmentInYear(enrollment.studentId(), academicYearId)) {
            throw new ConflictException(
                    "Student already has an active enrollment in the selected academic year");
        }

        // Mark enrollment as active again with the chosen placement
        if (repo.reactivateEnrollmentWithPlacement(enrollmentId, classId, academicYearId, rollNumber) == 0) {
            throw new ConflictException(
                    "Could not reactivate this enrollment");
        }

        // Remove the dues summary first: discontinuation_fee_summary.discontinuation_id
        // is ON DELETE RESTRICT, so deleting the discontinuation row while a summary
        // still points at it would fail and roll the reactivation back.
        repo.deleteFeeSummary(enrollmentId);

        // Remove the discontinuation record so the student reappears in active lists
        repo.deleteDiscontinuationRecord(enrollmentId);

        auditService.record(
                "UPDATE",
                "enrollment",
                enrollmentId,
                "{\"status\":\"DISCONTINUED\"}",
                "{\"status\":\"ACTIVE\",\"reason\":\"" + request.reason().trim().replace("\"", "\\\"") + "\",\"class_id\":" + classId + ",\"academic_year_id\":" + academicYearId + ",\"roll_number\":" + rollNumber + ",\"reactivated_at\":\"" + LocalDateTime.now() + "\"}"
        );
    }

    // End current transportation assignment
    private void endCurrentRouteAssignment(
            long enrollmentId,
            LocalDate exitDate) {

        StudentRouteResponse current;

        try {
            current = studentRouteService.findCurrent(enrollmentId);
        } catch (NotFoundException e) {
            return;
        }

        // A route assignment cannot have an end date before its own start date.
        // If the student exits before a scheduled route begins, close that
        // assignment on its start date instead of blocking discontinuation.
        LocalDate routeEndDate = current.startDate().isAfter(exitDate)
                ? current.startDate()
                : exitDate;
        studentRouteService.endAssignment(
                current.id(),
                new StudentRouteEndRequest(routeEndDate)
        );
    }
}


