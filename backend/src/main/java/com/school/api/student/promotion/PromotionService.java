package com.school.api.student.promotion;

import com.school.api.finance.FinanceRepository;
import com.school.api.finance.FinanceResponse;
import com.school.api.security.audit.AuditService;
import com.school.api.student.discontinuation.DiscontinuationRequest;
import com.school.api.student.discontinuation.DiscontinuationService;
import com.school.api.transport.studentroute.StudentRouteRepository;
import com.school.api.transport.studentroute.StudentRouteResponse;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class PromotionService {

    private final PromotionRepository repo;
    private final DiscontinuationService discontinuationService;
    private final AuditService auditService;
    private final StudentRouteRepository studentRouteRepository;
    private final FinanceRepository financeRepository;

    public PromotionService(
            PromotionRepository repo,
            DiscontinuationService discontinuationService,
            AuditService auditService,
            StudentRouteRepository studentRouteRepository,
            FinanceRepository financeRepository) {
        this.repo = repo;
        this.discontinuationService = discontinuationService;
        this.auditService = auditService;
        this.studentRouteRepository = studentRouteRepository;
        this.financeRepository = financeRepository;
    }

    @Transactional(readOnly = true)
    public PromotionResponse preview(PromotionRequest request) {
        Plan plan = buildPlan(request);
        return toResponse(plan, 0, request.graduationDate());
    }

    @Transactional
    public PromotionResponse confirm(PromotionRequest request) {
        Plan plan = buildPlan(request);
        Map<String, Integer> createdClassIds = ensureDestinationClassesExist(plan, Map.of());
        plan = planWithResolvedDestinationClasses(plan, createdClassIds);

        if (!plan.readyToConfirm()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Promotion cannot be confirmed. Resolve all manual assignments and invalid destination classes first."
            );
        }

        ensurePromoteAssignmentsHaveCreatedDestinationClass(plan, request.destinationAcademicYearId());

        // Lock destination classes to reduce concurrent roll-number conflicts.
        List<Integer> destinationClassIds = plan.students().stream()
                .filter(s -> "PROMOTE".equals(s.decision()))
                .map(StudentPlan::destinationClassId)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .sorted()
                .toList();

        repo.lockDestinationClasses(destinationClassIds);

        // Rebuild after locking so destination-year enrollments are checked again.
        plan = buildPlan(request);
        plan = planWithResolvedDestinationClasses(plan, createdClassIds);

        if (!plan.readyToConfirm()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Promotion data changed while confirming. Preview the promotion again."
            );
        }

        ensurePromoteAssignmentsHaveCreatedDestinationClass(plan, request.destinationAcademicYearId());

        int promoted = 0;
        int graduated = 0;
        Map<Integer, Integer> nextRollNumbers = new HashMap<>();

        for (StudentPlan student : plan.students()) {
            if ("EXCLUDED".equals(student.decision())
                    || "ALREADY_ENROLLED".equals(student.decision())) {
                continue;
            }

            if ("GRADUATE".equals(student.decision())) {
                LocalDate exitDate = request.graduationDate() != null
                        ? request.graduationDate()
                        : plan.sourceYear().endDate();

                String remarks = request.graduationRemarks();
                if (remarks == null || remarks.isBlank()) {
                    remarks = "Graduation during academic year "
                            + plan.sourceYear().name();
                }

                discontinuationService.discontinue(
                        student.source().sourceEnrollmentId(),
                        new DiscontinuationRequest(
                                exitDate,
                                "Passed out student in academic "
                                        + plan.sourceYear().name(),
                                remarks,
                                false
                        )
                );

                graduated++;
                continue;
            }

            if ("PROMOTE".equals(student.decision())) {
                Integer classId = student.destinationClassId();

                Integer nextRoll = nextRollNumbers.computeIfAbsent(
                        classId,
                        id -> repo.nextRollNumber(
                                id,
                                request.destinationAcademicYearId()
                        )
                );

                Integer promotedEnrollmentId = repo.insertEnrollment(
                        student.source(),
                        classId,
                        request.destinationAcademicYearId(),
                        nextRoll
                );
                auditService.record(
                        "INSERT",
                        "enrollment",
                        promotedEnrollmentId,
                        null,
                        "{\"student_id\":" + student.source().studentId() + ",\"class_id\":" + classId + ",\"academic_year_id\":" + request.destinationAcademicYearId() + ",\"roll_number\":" + nextRoll + "}"
                );

                carryForwardRouteIfAny(
                        student.source().sourceEnrollmentId(),
                        promotedEnrollmentId,
                        plan.destinationYear().startDate(),
                        "Promoted from previous enrollment " + student.source().sourceEnrollmentId()
                );

                carryForwardOutstandingDuesIfAny(
                        student.source().sourceEnrollmentId(),
                        promotedEnrollmentId,
                        plan.destinationYear().startDate(),
                        "Carry-forward due from previous enrollment " + student.source().sourceEnrollmentId()
                );

                nextRollNumbers.put(classId, nextRoll + 1);
                promoted++;
            }
        }

        int feeStructuresCopied = copyFeeStructures(plan, request);
        PromotionResponse response = toResponse(
                plan,
                feeStructuresCopied,
                request.graduationDate()
        );

        return new PromotionResponse(
                response.sourceAcademicYearId(),
                response.sourceAcademicYear(),
                response.destinationAcademicYearId(),
                response.destinationAcademicYear(),
                response.graduationDate(),
                response.totalSourceStudents(),
                promoted,
                graduated,
                response.excluded(),
                response.manualAssignmentRequired(),
                response.alreadyEnrolled(),
                feeStructuresCopied,
                true,
                response.students()
        );
    }

    private Plan buildPlan(PromotionRequest request) {
        if (request.sourceAcademicYearId()
                .equals(request.destinationAcademicYearId())) {
            throw badRequest(
                    "Source and destination academic years must be different"
            );
        }

        PromotionRepository.AcademicYearInfo sourceYear =
                repo.findAcademicYear(request.sourceAcademicYearId())
                        .orElseThrow(() -> notFound(
                                "Source academic year not found"
                        ));

        PromotionRepository.AcademicYearInfo destinationYear =
                repo.findAcademicYear(request.destinationAcademicYearId())
                        .orElseThrow(() -> notFound(
                                "Destination academic year not found"
                        ));

        if (request.graduationDate() != null
                && request.graduationDate().isBefore(sourceYear.startDate())) {
            throw badRequest(
                    "Graduation date cannot be before the source academic year starts"
            );
        }

        if (request.graduationDate() != null
                && request.graduationDate().isAfter(sourceYear.endDate())) {
            throw badRequest(
                    "Graduation date cannot be after the source academic year ends"
            );
        }

        List<PromotionRepository.SourceStudent> sourceStudents =
                repo.findActiveStudents(sourceYear.id());

        Map<Integer, Integer> classMappings = new LinkedHashMap<>();

        for (PromotionRequest.ClassMapping mapping :
                safe(request.classMappings())) {
            if (classMappings.putIfAbsent(
                    mapping.sourceClassId(),
                    mapping.destinationClassId()) != null) {
                throw badRequest(
                        "A source class has been mapped more than once"
                );
            }

            boolean sourceClassFound = sourceStudents.stream()
                    .anyMatch(s -> s.sourceClassId()
                            .equals(mapping.sourceClassId()));

            if (!sourceClassFound) {
                throw badRequest(
                        "A mapped source class has no active students in the source year: "
                                + mapping.sourceClassId()
                );
            }
        }

        Set<Integer> graduatingClassIds =
                new HashSet<>(safe(request.graduatingClassIds()));

        Set<Integer> passedOutStudentIds =
                new HashSet<>(safe(request.passedOutStudentIds()));

        Set<Integer> excludedStudentIds =
                new HashSet<>(safe(request.excludedStudentIds()));

        if (!java.util.Collections.disjoint(
                passedOutStudentIds,
                excludedStudentIds)) {
            throw badRequest(
                    "A student cannot be both passed out and excluded"
            );
        }

        Map<Integer, Integer> individualAssignments = new LinkedHashMap<>();

        for (PromotionRequest.StudentAssignment assignment :
                safe(request.individualAssignments())) {
            if (individualAssignments.putIfAbsent(
                    assignment.studentId(),
                    assignment.destinationClassId()) != null) {
                throw badRequest(
                        "A student has more than one individual destination assignment"
                );
            }
        }

        Set<Integer> sourceClassIds = new HashSet<>();
        Set<Integer> sourceStudentIds = new HashSet<>();

        for (PromotionRepository.SourceStudent student : sourceStudents) {
            sourceClassIds.add(student.sourceClassId());
            sourceStudentIds.add(student.studentId());
        }

        if (!sourceClassIds.containsAll(graduatingClassIds)) {
            throw badRequest(
                    "A selected graduating class is not part of the source year's active enrollments"
            );
        }

        if (!sourceStudentIds.containsAll(passedOutStudentIds)) {
            throw badRequest(
                    "A selected passed-out student is not actively enrolled in the source year"
            );
        }

        if (!sourceStudentIds.containsAll(excludedStudentIds)) {
            throw badRequest(
                    "An excluded student is not actively enrolled in the source year"
            );
        }

        if (!sourceStudentIds.containsAll(individualAssignments.keySet())) {
            throw badRequest(
                    "An individual assignment contains a student outside the source year"
            );
        }

        for (Integer studentId : passedOutStudentIds) {
            PromotionRepository.SourceStudent student = sourceStudents.stream()
                    .filter(s -> s.studentId().equals(studentId))
                    .findFirst()
                    .orElseThrow();

            if (!graduatingClassIds.contains(student.sourceClassId())) {
                throw badRequest(
                        "Passed-out students must belong to a staff-selected graduating class"
                );
            }

            if (individualAssignments.containsKey(studentId)) {
                throw badRequest(
                        "A passed-out student cannot also receive a destination class assignment"
                );
            }
        }

        for (Map.Entry<Integer, Integer> mapping : classMappings.entrySet()) {
            if (!repo.activeClassExists(mapping.getValue(), destinationYear.id())) {
                throw badRequest(
                        "Mapped destination class is missing or inactive: "
                                + mapping.getValue()
                );
            }
        }

        for (Integer destinationClassId : individualAssignments.values()) {
            if (!repo.activeClassExists(destinationClassId, destinationYear.id())) {
                throw badRequest(
                        "An individual destination class is missing or inactive: "
                                + destinationClassId
                );
            }
        }

        List<StudentPlan> decisions = new ArrayList<>();

        for (PromotionRepository.SourceStudent student : sourceStudents) {
            Integer studentId = student.studentId();

            if (excludedStudentIds.contains(studentId)) {
                decisions.add(new StudentPlan(
                        student, null, null, null,
                        "EXCLUDED",
                        "Excluded by staff"
                ));
                continue;
            }

            if (graduatingClassIds.contains(student.sourceClassId())
                    && passedOutStudentIds.contains(studentId)) {
                decisions.add(new StudentPlan(
                        student, null, null, null,
                        "GRADUATE",
                        "Will be discontinued as a graduate"
                ));
                continue;
            }

            Integer destinationClassId =
                    individualAssignments.get(studentId);

            if (destinationClassId == null) {
                destinationClassId =
                        classMappings.get(student.sourceClassId());
            }

            GradeProjection inferred = null;
            if (destinationClassId == null) {
                inferred = inferNextClass(student.sourceGrade(), student.sourceSection());
            }

            if (destinationClassId == null && inferred == null) {
                decisions.add(new StudentPlan(
                        student, null, null, null,
                        "MANUAL_ASSIGNMENT_REQUIRED",
                        "No destination class mapping exists for this student"
                ));
                continue;
            }

            if (repo.enrollmentExists(studentId, destinationYear.id())) {
                decisions.add(new StudentPlan(
                        student, destinationClassId, null, null,
                        "ALREADY_ENROLLED",
                        "Student already has an enrollment in the destination year"
                ));
                continue;
            }

            final Integer resolvedDestinationClassId = destinationClassId;
            final GradeProjection resolvedProjection = inferred;

            PromotionRepository.ClassInfo destinationClass = null;

            if (resolvedDestinationClassId != null) {
                destinationClass =
                        repo.findClass(resolvedDestinationClassId, destinationYear.id()).orElse(null);
            } else {
                destinationClass = repo.findClassByGradeAndSection(
                        resolvedProjection.grade(),
                        resolvedProjection.section(),
                        destinationYear.id()).orElse(null);
            }

            if (destinationClass == null && resolvedDestinationClassId == null) {
                decisions.add(new StudentPlan(
                        student,
                        null,
                        resolvedProjection.grade(),
                        resolvedProjection.section(),
                        "PROMOTE",
                        "Destination class will be created automatically on confirmation"
                ));
                continue;
            }

            if (destinationClass == null) {
                throw badRequest(
                        "Destination class not found: "
                                + resolvedDestinationClassId
                );
            }

            decisions.add(new StudentPlan(
                    student,
                    destinationClass.id(),
                    destinationClass.grade(),
                    destinationClass.section(),
                    "PROMOTE",
                    individualAssignments.containsKey(studentId)
                            ? "Individual destination assignment"
                            : (resolvedDestinationClassId == null ? "Destination class will be created automatically" : "Mapped from source class")
            ));
        }

        boolean ready = decisions.stream().noneMatch(s ->
                "MANUAL_ASSIGNMENT_REQUIRED".equals(s.decision()));

        return new Plan(
                sourceYear,
                destinationYear,
                decisions,
                ready
        );
    }

    private Map<String, Integer> ensureDestinationClassesExist(Plan plan, Map<String, Integer> knownClassIds) {
        Map<String, Integer> resolved = new HashMap<>(knownClassIds);
        List<StudentPlan> students = new ArrayList<>();

        for (StudentPlan student : plan.students()) {
            if (!"PROMOTE".equals(student.decision())) {
                students.add(student);
                continue;
            }

            Integer destinationClassId = student.destinationClassId();
            String classKey = null;
            if (destinationClassId == null) {
                GradeProjection inferred = inferNextClass(
                        student.source().sourceGrade(),
                        student.source().sourceSection());

                if (inferred == null) {
                    students.add(student);
                    continue;
                }

                classKey = keyFor(inferred.grade(), inferred.section());
                destinationClassId = resolved.get(classKey);
                if (destinationClassId == null) {
                    destinationClassId = repo.findClassByGradeAndSection(
                            inferred.grade(),
                            inferred.section(),
                            plan.destinationYear().id())
                            .map(PromotionRepository.ClassInfo::id)
                            .orElse(null);
                }
                if (destinationClassId == null) {
                    destinationClassId = repo.insertClass(
                            plan.destinationYear().id(),
                            inferred.grade(),
                            inferred.section());
                }
                resolved.put(classKey, destinationClassId);
            }

            students.add(new StudentPlan(
                    student.source(),
                    destinationClassId,
                    student.destinationGrade() != null ? student.destinationGrade() : inferNextClass(student.source().sourceGrade(), student.source().sourceSection()).grade(),
                    student.destinationSection() != null ? student.destinationSection() : inferNextClass(student.source().sourceGrade(), student.source().sourceSection()).section(),
                    student.decision(),
                    destinationClassId != null && student.destinationClassId() == null
                            ? "Destination class created for promotion"
                            : student.message()
            ));
        }

        return resolved;
    }

    private Plan planWithResolvedDestinationClasses(Plan plan, Map<String, Integer> createdClassIds) {
        List<StudentPlan> students = new ArrayList<>();

        for (StudentPlan student : plan.students()) {
            if (!"PROMOTE".equals(student.decision())) {
                students.add(student);
                continue;
            }

            Integer destinationClassId = student.destinationClassId();
            if (destinationClassId == null) {
                GradeProjection inferred = inferNextClass(
                        student.source().sourceGrade(),
                        student.source().sourceSection());
                if (inferred != null) {
                    destinationClassId = createdClassIds.getOrDefault(
                            keyFor(inferred.grade(), inferred.section()),
                            null
                    );
                }
            }

            if (destinationClassId != null) {
                students.add(new StudentPlan(
                        student.source(),
                        destinationClassId,
                        student.destinationGrade() != null ? student.destinationGrade() : inferNextClass(student.source().sourceGrade(), student.source().sourceSection()).grade(),
                        student.destinationSection() != null ? student.destinationSection() : inferNextClass(student.source().sourceGrade(), student.source().sourceSection()).section(),
                        student.decision(),
                        student.message()
                ));
                continue;
            }

            students.add(student);
        }

        return new Plan(plan.sourceYear(), plan.destinationYear(), students, plan.readyToConfirm());
    }

    private void ensurePromoteAssignmentsHaveCreatedDestinationClass(Plan plan, Integer destinationAcademicYearId) {
        List<Integer> missingDestinationClasses = plan.students().stream()
                .filter(student -> "PROMOTE".equals(student.decision()))
                .map(StudentPlan::destinationClassId)
                .filter(java.util.Objects::isNull)
                .distinct()
                .toList();

        if (!missingDestinationClasses.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Promotion cannot be confirmed because the required destination class was not created: "
                            + missingDestinationClasses
            );
        }

        List<Integer> invalidDestinationClasses = plan.students().stream()
                .filter(student -> "PROMOTE".equals(student.decision()))
                .map(StudentPlan::destinationClassId)
                .filter(java.util.Objects::nonNull)
                .filter(classId -> !repo.activeClassExists(classId, destinationAcademicYearId))
                .distinct()
                .toList();

        if (!invalidDestinationClasses.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Promotion cannot be confirmed because the target destination class does not exist in the destination year: "
                            + invalidDestinationClasses
            );
        }
    }

    private void carryForwardRouteIfAny(
            Integer sourceEnrollmentId,
            Integer destinationEnrollmentId,
            LocalDate startDate,
            String reason) {

        StudentRouteResponse currentRoute = studentRouteRepository
                .findCurrentByEnrollment(sourceEnrollmentId.longValue())
                .orElse(null);

        if (currentRoute == null || currentRoute.routeId() == null) {
            return;
        }

        long assignmentId = studentRouteRepository.insert(
                destinationEnrollmentId.longValue(),
                currentRoute.routeId(),
                startDate,
                reason
        );

        auditService.record(
                "INSERT",
                "student_route",
                assignmentId,
                null,
                "{\"enrollment_id\":" + destinationEnrollmentId + ",\"route_id\":" + currentRoute.routeId() + ",\"start_date\":\"" + startDate + "\",\"reason\":\"" + reason.replace("\\", "\\\\").replace("\"", "\\\"") + "\"}"
        );
    }

    private void carryForwardOutstandingDuesIfAny(
            Integer sourceEnrollmentId,
            Integer destinationEnrollmentId,
            LocalDate startDate,
            String remarks) {

        List<FinanceResponse.FeeKindBalance> balances = financeRepository.findFeeKindBalances(
                sourceEnrollmentId.longValue(),
                LocalDate.now()
        );

        for (FinanceResponse.FeeKindBalance balance : balances) {
            if (balance.balance() == null || balance.balance().signum() <= 0) {
                continue;
            }

            financeRepository.insertCharge(
                    destinationEnrollmentId.longValue(),
                    balance.feeKindId(),
                    null,
                    null,
                    "PROMOTION_CARRY_FORWARD:" + sourceEnrollmentId + ":" + balance.feeKindId(),
                    balance.balance(),
                    startDate,
                    remarks
            );
        }
    }

    private int copyFeeStructures(Plan plan, PromotionRequest request) {
        Set<String> copiedPairs = new LinkedHashSet<>();
        int totalCopied = 0;

        // Copy structures for all class mappings.
        for (PromotionRequest.ClassMapping mapping :
                safe(request.classMappings())) {
            String key = mapping.sourceClassId()
                    + ":" + mapping.destinationClassId();

            if (copiedPairs.add(key)) {
                totalCopied += repo.copyFeeStructures(
                        mapping.sourceClassId(),
                        mapping.destinationClassId(),
                        plan.sourceYear().id(),
                        plan.destinationYear().id()
                );
            }
        }

        // Also copy structures for individual student destination assignments.
        for (StudentPlan student : plan.students()) {
            if (!"PROMOTE".equals(student.decision())) {
                continue;
            }

            Integer sourceClassId = student.source().sourceClassId();
            Integer destinationClassId = student.destinationClassId();
            String key = sourceClassId + ":" + destinationClassId;

            if (copiedPairs.add(key)) {
                totalCopied += repo.copyFeeStructures(
                        sourceClassId,
                        destinationClassId,
                        plan.sourceYear().id(),
                        plan.destinationYear().id()
                );
            }
        }

        return totalCopied;
    }

    private PromotionResponse toResponse(
            Plan plan,
            int feeStructuresCopied,
            LocalDate requestedGraduationDate) {

        List<PromotionResponse.StudentDecision> students =
                plan.students().stream()
                        .map(s -> new PromotionResponse.StudentDecision(
                                s.source().sourceEnrollmentId(),
                                s.source().studentId(),
                                s.source().studentName(),
                                s.source().admissionNumber(),
                                s.source().sourceClassId(),
                                s.source().sourceGrade(),
                                s.source().sourceSection(),
                                s.source().previousRollNumber(),
                                s.destinationClassId(),
                                s.destinationGrade(),
                                s.destinationSection(),
                                s.decision(),
                                s.message()
                        ))
                        .toList();

        int promote = count(plan, "PROMOTE");
        int graduate = count(plan, "GRADUATE");
        int excluded = count(plan, "EXCLUDED");
        int manual = count(plan, "MANUAL_ASSIGNMENT_REQUIRED");
        int alreadyEnrolled = count(plan, "ALREADY_ENROLLED");

        LocalDate graduationDate = requestedGraduationDate != null
                ? requestedGraduationDate
                : plan.sourceYear().endDate();

        return new PromotionResponse(
                plan.sourceYear().id(),
                plan.sourceYear().name(),
                plan.destinationYear().id(),
                plan.destinationYear().name(),
                graduationDate,
                plan.students().size(),
                promote,
                graduate,
                excluded,
                manual,
                alreadyEnrolled,
                feeStructuresCopied,
                plan.readyToConfirm(),
                students
        );
    }

    private int count(Plan plan, String decision) {
        return (int) plan.students().stream()
                .filter(s -> decision.equals(s.decision()))
                .count();
    }

    private GradeProjection inferNextClass(String sourceGrade, String sourceSection) {
        if (sourceGrade == null || sourceGrade.isBlank()) {
            return null;
        }

        String cleanGrade = sourceGrade.trim();
        String normalizedGrade = cleanGrade.replaceFirst("(?i)^(class|grade|standard|std)\\s+", "").trim();

        String section = sourceSection == null || sourceSection.isBlank()
                ? inferSectionFromGrade(normalizedGrade)
                : sourceSection.trim();

        String streamSuffix = "";
        String baseGrade = normalizedGrade;
        if (normalizedGrade.matches("(?i).*[-–:].*")) {
            String[] parts = normalizedGrade.split("[-–:]", 2);
            baseGrade = parts[0].trim();
            String remainder = parts.length > 1 ? parts[1].trim() : "";
            if (!remainder.isEmpty() && remainder.length() > 1) {
                streamSuffix = remainder;
            }
        }

        String canonical = baseGrade.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]", "")
                .replaceAll("(?:st|nd|rd|th)$", "");

        String nextGradeValue;
        if ("prenursery".equals(canonical) || "preprimary".equals(canonical)
                || "playgroup".equals(canonical) || "pg".equals(canonical)) {
            nextGradeValue = "Nursery";
        } else if ("nursery".equals(canonical) || "nur".equals(canonical)) {
            nextGradeValue = "LKG";
        } else if ("lkg".equals(canonical) || "lowerkg".equals(canonical)
                || "lowerkindergarten".equals(canonical)) {
            nextGradeValue = "UKG";
        } else if ("ukg".equals(canonical) || "upperkg".equals(canonical)
                || "upperkindergarten".equals(canonical)) {
            nextGradeValue = "1";
        } else if (canonical.matches("\\d+")) {
            nextGradeValue = String.valueOf(Integer.parseInt(canonical) + 1);
        } else {
            Map<String, Integer> romanNumbers = new HashMap<>();
            romanNumbers.put("i", 1);
            romanNumbers.put("ii", 2);
            romanNumbers.put("iii", 3);
            romanNumbers.put("iv", 4);
            romanNumbers.put("v", 5);
            romanNumbers.put("vi", 6);
            romanNumbers.put("vii", 7);
            romanNumbers.put("viii", 8);
            romanNumbers.put("ix", 9);
            romanNumbers.put("x", 10);
            romanNumbers.put("xi", 11);
            romanNumbers.put("xii", 12);
            Integer romanValue = romanNumbers.get(canonical);
            if (romanValue == null || romanValue >= 12) {
                return null;
            }
            nextGradeValue = String.valueOf(romanValue + 1);
        }

        if (!streamSuffix.isBlank()) {
            nextGradeValue = nextGradeValue + " - " + streamSuffix;
        }

        return new GradeProjection(nextGradeValue, section);
    }

    private String inferSectionFromGrade(String sourceGrade) {
        if (sourceGrade == null || sourceGrade.isBlank()) {
            return null;
        }

        Matcher matcher = Pattern.compile("(?i)(?:^|[-–:])\\s*([a-z])\\s*$").matcher(sourceGrade.trim());
        if (matcher.find()) {
            return matcher.group(1).toUpperCase(Locale.ROOT);
        }
        return null;
    }

    private String keyFor(String grade, String section) {
        return (grade == null ? "" : grade.trim()) + "|" + (section == null ? "" : section.trim());
    }

    private static <T> List<T> safe(List<T> values) {
        return values == null ? List.of() : values;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }

    private record GradeProjection(String grade, String section) {}

    private record StudentPlan(
            PromotionRepository.SourceStudent source,
            Integer destinationClassId,
            String destinationGrade,
            String destinationSection,
            String decision,
            String message) {
    }

    private record Plan(
            PromotionRepository.AcademicYearInfo sourceYear,
            PromotionRepository.AcademicYearInfo destinationYear,
            List<StudentPlan> students,
            boolean readyToConfirm) {
    }
}