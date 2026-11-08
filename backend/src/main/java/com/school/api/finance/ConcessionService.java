package com.school.api.finance;

import com.school.api.common.NotFoundException;
import com.school.api.student.enrollment.EnrollmentView;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class ConcessionService {

    private final ConcessionRepository repository;

    public ConcessionService(ConcessionRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<ConcessionResponse> listConcessions(Integer studentId, Integer academicYearId) {

        return repository.findConcessions(studentId, academicYearId);
    }

    @Transactional(readOnly = true)
    public ConcessionResponse getConcession(long enrollmentId) {

        return repository.findByEnrollment(enrollmentId)
                .orElseThrow(() -> new NotFoundException("Concession not found"));
    }

    @Transactional
    public List<ConcessionResponse> applyConcessions(
            List<Integer> studentIds,
            Integer academicYearId,
            BigDecimal amount,
            String frequency,
            String reason) {

        List<ConcessionResponse> applied = studentIds.stream()
                .map(studentId -> {
                    EnrollmentView enrollment = repository.findEnrollmentForStudentAndYear(
                            studentId, academicYearId);
                    repository.apply(enrollment.id(), amount, frequency, reason);
                    return new ConcessionResponse(
                            enrollment.id(),
                            enrollment.studentId(),
                            enrollment.studentName(),
                            enrollment.admissionNumber(),
                            enrollment.academicYear(),
                            amount,
                            frequency,
                            reason);
                })
                .toList();

        if (applied.isEmpty()) {
            throw new NotFoundException("No enrollments found for the selected students and academic year");
        }

        return applied;
    }

    @Transactional
    public ConcessionResponse updateConcession(
            long enrollmentId,
            BigDecimal amount,
            String frequency,
            String reason) {

        int updated = repository.apply(enrollmentId, amount, frequency, reason);
        if (updated == 0) {
            throw new NotFoundException("Concession not found or enrollment not active");
        }
        return getConcession(enrollmentId);
    }

    @Transactional
    public void deleteConcession(long enrollmentId) {

        int removed = repository.remove(enrollmentId);
        if (removed == 0) {
            throw new NotFoundException("Concession not found or enrollment not active");
        }
    }
}
