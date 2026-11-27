package com.school.api.finance.fees;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import com.school.api.finance.FinanceRepository;
import com.school.api.finance.ChargeGenerationService;
import com.school.api.security.audit.AuditService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class FeesService {

    private final FeesRepository repo;
    private final FinanceRepository financeRepo;
    private final ChargeGenerationService chargeGenerationService;
    private final AuditService auditService;

    public FeesService(
            FeesRepository repo,
            FinanceRepository financeRepo,
            ChargeGenerationService chargeGenerationService,
            AuditService auditService) {
        this.repo = repo;
        this.financeRepo = financeRepo;
        this.chargeGenerationService = chargeGenerationService;
        this.auditService = auditService;
    }

    // List fee structures
    @Transactional(readOnly = true)
    public List<FeesResponse.Fee> findAll(
            Long academicYearId,
            Long classId) {

        return repo.findAll(academicYearId, classId);
    }

    // Get fee structure
    @Transactional(readOnly = true)
    public FeesResponse.Fee findById(long id) {

        return getFee(id);
    }

    // Create fee structure
    @Transactional
    public FeesResponse.Fee create(
            FeesRequest.Create request) {

        rejectTransportFeeKind(request.feeKindId());

        long id = repo.insert(
                request.classId(),
                request.academicYearId(),
                request.feeKindId(),
                request.amount()
        );
        auditService.record(
                "INSERT",
                "fee_structure",
                id,
                null,
                "{\"class_id\":" + request.classId() + ",\"academic_year_id\":" + request.academicYearId() + ",\"fee_kind_id\":" + request.feeKindId() + ",\"amount\":\"" + request.amount() + "\"}"
        );

        assignFeeToStudents(
                request.classId(),
                request.academicYearId(),
                request.feeKindId(),
                id,
                request.amount()
        );

        return getFee(id);
    }

    // Update fee structure and record history
    @Transactional
    public FeesResponse.Fee update(
            long id,
            FeesRequest.Update request,
            long changedBy) {

        BigDecimal oldAmount = repo.findAmountForUpdate(id)
                .orElseThrow(() -> new NotFoundException(
                        "Fee structure not found"));

        BigDecimal newAmount = request.amount();

        // Do not create history if the amount has not changed
        if (oldAmount.compareTo(newAmount) != 0) {

            repo.updateAmount(id, newAmount);

            repo.insertHistory(
                    id,
                    oldAmount,
                    newAmount,
                    request.effectiveDate(),
                    changedBy,
                    request.remarks().trim()
            );

            financeRepo.updateChargesForFeeStructure(id, newAmount);
        }

        auditService.record(
                "UPDATE",
                "fee_structure",
                id,
                "{\"amount\":\"" + oldAmount + "\"}",
                "{\"amount\":\"" + newAmount + "\"}"
        );

        return getFee(id);
    }

    // Get fee change history
    @Transactional(readOnly = true)
    public List<FeesResponse.History> findHistory(long id) {

        getFee(id);

        return repo.findHistory(id);
    }

    // Apply a fee kind to all active or selected classes
    @Transactional
    public FeesResponse.ApplyResult apply(
            FeesRequest.Apply request) {

        rejectTransportFeeKind(request.feeKindId());

        List<Long> classIds;

        if (request.applyToAllClasses()) {

            classIds = repo.findActiveClassIds(request.academicYearId());

        } else {

            if (request.classIds() == null
                    || request.classIds().isEmpty()) {

                throw new BadRequestException(
                        "Select at least one class or choose all classes");
            }

            Set<Long> uniqueIds =
                    new LinkedHashSet<>(request.classIds());

            if (uniqueIds.size() != request.classIds().size()) {
                throw new BadRequestException(
                        "Duplicate class IDs are not allowed");
            }

            classIds = new ArrayList<>(uniqueIds);

            List<Long> validClassIds =
                    repo.findActiveClassIdsByIds(classIds, request.academicYearId());

            if (validClassIds.size() != classIds.size()) {
                throw new BadRequestException(
                        "One or more selected classes do not exist or are inactive");
            }
        }

        int createdCount = 0;

        List<Long> skippedClassIds = new ArrayList<>();

        for (Long classId : classIds) {

            var inserted = repo.insertIfAbsent(
                    classId,
                    request.academicYearId(),
                    request.feeKindId(),
                    request.amount()
            );

            long feeStructureId;
            if (inserted.isPresent()) {
                feeStructureId = inserted.get();
                createdCount++;
                auditService.record(
                        "INSERT",
                        "fee_structure",
                        feeStructureId,
                        null,
                        "{\"class_id\":" + classId + ",\"academic_year_id\":" + request.academicYearId() + ",\"fee_kind_id\":" + request.feeKindId() + ",\"amount\":\"" + request.amount() + "\"}"
                );
            } else {
                var existingId = repo.findIdByClassAndYearAndKind(
                        classId,
                        request.academicYearId(),
                        request.feeKindId()
                );
                if (existingId.isPresent()) {
                    feeStructureId = existingId.get();
                    // The persisted structure is authoritative when an apply is
                    // repeated. Do not post the request amount against an
                    // existing structure with a different configured amount.
                    var existingFee = repo.findById(feeStructureId);
                    if (existingFee.isEmpty()) {
                        skippedClassIds.add(classId);
                        continue;
                    }
                    assignFeeToStudents(
                            classId,
                            request.academicYearId(),
                            request.feeKindId(),
                            feeStructureId,
                            existingFee.get().amount()
                    );
                    continue;
                } else {
                    skippedClassIds.add(classId);
                    continue;
                }
            }

            assignFeeToStudents(
                    classId,
                    request.academicYearId(),
                    request.feeKindId(),
                    feeStructureId,
                    request.amount()
            );
        }

        return new FeesResponse.ApplyResult(
                request.academicYearId(),
                request.feeKindId(),
                request.amount(),
                createdCount,
                skippedClassIds.size(),
                skippedClassIds
        );
    }

    public int assignFeeToStudents(
            long classId,
            long academicYearId,
            long feeKindId,
            long feeStructureId,
            BigDecimal amount) {

        var feeKind = financeRepo.findFeeKind(feeKindId)
                .orElseThrow(() -> new NotFoundException("Fee kind not found"));
        if ("one_time".equals(feeKind.frequency())) {
            return 0;
        }

        List<Long> enrollmentIds = financeRepo
                .findActiveEnrollmentIdsForClass(classId, academicYearId);
        return enrollmentIds.stream()
                .mapToInt(id -> chargeGenerationService.generateDueRecurringChargesForEnrollment(id))
                .sum();
    }

    // Sync / assign all class fee structures for an individual student enrollment
    @Transactional
    public int syncEnrollmentFees(long enrollmentId) {
        return chargeGenerationService.generateDueRecurringChargesForEnrollment(enrollmentId);
    }

    // Sync all class fee structures for all active students in a class
    @Transactional
    public int syncClassFees(long classId, long academicYearId) {
        return financeRepo.findActiveEnrollmentIdsForClass(classId, academicYearId).stream()
                .mapToInt(chargeGenerationService::generateDueRecurringChargesForEnrollment)
                .sum();
    }

    private void rejectTransportFeeKind(long feeKindId) {
        var feeKind = financeRepo.findFeeKind(feeKindId)
                .orElseThrow(() -> new NotFoundException("Fee kind not found"));
        if (feeKind.name() != null
                && feeKind.name().toLowerCase(Locale.ROOT).contains("transport")) {
            throw new BadRequestException(
                    "Transport fee can only be applied through Transport page");
        }
    }

    // Common fee lookup
    private FeesResponse.Fee getFee(long id) {
        return repo.findById(id)
                .orElseThrow(() -> new NotFoundException(
                        "Fee structure not found"));
    }
}

