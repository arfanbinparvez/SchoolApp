import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, CreditCard, Eye, EyeOff, Pencil, Plus, RefreshCw } from "lucide-react"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge, statusTone } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { ErrorSummary } from "@/components/ui/error-summary"
import { DateInput, Input, Select, Textarea } from "@/components/ui/input"
import { SidePanel } from "@/components/ui/side-panel"
import { Dialog, DialogPortal, DialogBackdrop, DialogViewport, DialogPopup, DialogHeader, DialogFooter } from "@/components/ui/dialog"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import {
  createPayment,
  deleteConcession,
  discontinueEnrollment,
  getFinanceStatement,
  getStudentEnrollments,
  getStudentMovements,
  getStudentForEditing,
  getRouteAssignments,
  listFeeKinds,
  listFeeStructures,
  listRoutes,
  listRouteFares,
  syncEnrollmentFees,
  updateConcession,
  updateEnrollment,
  updateFamily,
  updateStudent,
  getStudentNotes,
  createStudentNote,
  updateStudentNote,
  deleteStudentNote,
  getPreviousBalance,
  listYears,
  type EnrollmentView,
  type MovementView,
} from "@/lib/api"
import { asBool, classTitle, formatCurrency, formatDate, formatDateTime, formatMonthYear, maskIdentifier, todayIso } from "@/lib/format"
import {
  CATEGORIES,
  GENDERS,
  RELIGIONS,
  buildEnrollmentPayload,
  buildFamilyPayload,
  buildStudentPayload,
  draftFromRecord,
  firstErrorField,
  hasHiddenIdentifiers,
  isMaskedValue,
  issuesFromError,
  toErrorItems,
  validateEnrollmentFields,
  validateFamilyFields,
  validateStudentFields,
  type FieldErrors,
  type StudentDraft,
} from "@/lib/student-validation"
import { cn } from "@/lib/utils"

type Tab = "enrollments" | "details" | "family" | "fees" | "notes"
type Panel = "student" | "family" | "enrollment" | "payment" | "concession" | null

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "enrollments", label: "Enrollment history" },
  { id: "details", label: "Student details" },
  { id: "family", label: "Family" },
  { id: "fees", label: "Fee details" },
  { id: "notes", label: "Notes" },
]

export function StudentDetailPage() {
  const queryClient = useQueryClient()
  const { id } = useParams()
  const studentId = Number(id)
  const [tab, setTab] = useState<Tab>("enrollments")
  const [preferredEnrollmentId, setPreferredEnrollmentId] = useState<number | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [draft, setDraft] = useState<StudentDraft | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [revealedAadhaar, setRevealedAadhaar] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [discontinuePanel, setDiscontinuePanel] = useState<boolean>(false)
  const [discontinueDraft, setDiscontinueDraft] = useState<{
    discontinuationDate: string
    reason: string
    remarks: string
    duesCleared: boolean
  } | null>(null)
  const [discontinueErrors, setDiscontinueErrors] = useState<{ discontinuationDate?: string; reason?: string }>({})
  const [discontinueFormError, setDiscontinueFormError] = useState<string | null>(null)

  // Notes dialog state
  const [noteDialogOpen, setNoteDialogOpen] = useState(false)
  const [noteDialogMode, setNoteDialogMode] = useState<"create" | "view" | "edit">("create")
  const [noteDialogNoteId, setNoteDialogNoteId] = useState<number | null>(null)
  const [noteDialogText, setNoteDialogText] = useState("")
  const [noteError, setNoteError] = useState<string | null>(null)

  // Payment panel state
  const [paymentFeeKindId, setPaymentFeeKindId] = useState("")
  const [paymentAmount, setPaymentAmount] = useState("")
  const [paymentPaidOn, setPaymentPaidOn] = useState(() => todayIso())
  const [paymentMode, setPaymentMode] = useState("cash")
  const [paymentReceiptNumber, setPaymentReceiptNumber] = useState("")
  const [paymentRemarks, setPaymentRemarks] = useState("")
  const [paymentError, setPaymentError] = useState<string | null>(null)

// Concession panel state
const [concessionAmountInput, setConcessionAmountInput] = useState("")
const [concessionFrequencyInput, setConcessionFrequencyInput] = useState("monthly")
const [concessionReasonInput, setConcessionReasonInput] = useState("")
const [concessionError, setConcessionError] = useState<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ["student", studentId],
    queryFn: () => getStudentForEditing(studentId),
    enabled: Number.isFinite(studentId),
  })
  const enrollmentsQuery = useQuery({
    queryKey: ["student-enrollments", studentId],
    queryFn: () => getStudentEnrollments(studentId),
    enabled: Number.isFinite(studentId),
  })
  const movementsQuery = useQuery({
    queryKey: ["student-movements", studentId],
    queryFn: () => getStudentMovements(studentId),
    enabled: Number.isFinite(studentId),
  })
  const notesQuery = useQuery({
    queryKey: ["student-notes", studentId],
    queryFn: () => getStudentNotes(studentId),
    enabled: Number.isFinite(studentId),
  })
  const previousBalanceQuery = useQuery({
    queryKey: ["previous-balance", studentId],
    queryFn: () => getPreviousBalance(studentId),
    enabled: Number.isFinite(studentId),
  })
  const notes = useMemo(() => notesQuery.data ?? [], [notesQuery.data])

  const enrollments = useMemo(() => enrollmentsQuery.data ?? [], [enrollmentsQuery.data])
  const movements = useMemo(() => movementsQuery.data ?? [], [movementsQuery.data])

  const currentMonthMovements = useMemo(() => {
    const today = new Date(todayIso())
    return movements.filter((m) => {
      const d = new Date(m.movementDate)
      return d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth()
    })
  }, [movements])

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const currentYearId = (yearsQuery.data ?? []).find((year) => asBool(year.isCurrent, year.current))?.id

  const selectedEnrollment: EnrollmentView | undefined = useMemo(() => {
    const chosen = preferredEnrollmentId
      ? enrollments.find((item) => item.id === preferredEnrollmentId)
      : undefined
    return (
      chosen
      ?? (currentYearId != null ? enrollments.find((item) => item.academicYearId === currentYearId) : undefined)
      ?? enrollments.find((item) => item.status.toLowerCase().includes("active"))
      ?? enrollments[0]
    )
  }, [enrollments, preferredEnrollmentId, currentYearId])

  const financeStatementQuery = useQuery({
    queryKey: ["finance-statement", selectedEnrollment?.id],
    queryFn: async () => {
      await syncEnrollmentFees(selectedEnrollment!.id)
      return getFinanceStatement(selectedEnrollment!.id)
    },
    enabled: Boolean(selectedEnrollment),
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  })

  const feeKindsQuery = useQuery({
    queryKey: ["fee-kinds"],
    queryFn: listFeeKinds,
  })

  const feeStructuresQuery = useQuery({
    queryKey: ["fee-structures", selectedEnrollment?.academicYearId, selectedEnrollment?.classId],
    queryFn: () => listFeeStructures(selectedEnrollment!.academicYearId, selectedEnrollment!.classId),
    enabled: Boolean(selectedEnrollment?.academicYearId && selectedEnrollment?.classId),
  })

  const routeAssignmentsQuery = useQuery({
    queryKey: ["route-assignments", selectedEnrollment?.id],
    queryFn: () => getRouteAssignments(selectedEnrollment!.id),
    enabled: Boolean(selectedEnrollment),
  })
  const routesQuery = useQuery({ queryKey: ["transport-routes"], queryFn: listRoutes })
  const routeFaresQuery = useQuery({
    queryKey: ["route-fares", selectedEnrollment?.academicYearId],
    queryFn: () => listRouteFares(undefined, selectedEnrollment!.academicYearId),
    enabled: Boolean(selectedEnrollment),
  })
  const currentRouteAssignment = routeAssignmentsQuery.data?.find((assignment) => !assignment.endDate)
  const assignedRoute = routesQuery.data?.find((route) => route.id === currentRouteAssignment?.routeId)
  const assignedFare = routeFaresQuery.data?.find((fare) => fare.routeId === currentRouteAssignment?.routeId)
  const payableFeeKinds = financeStatementQuery.data?.dues.outstandingDues && financeStatementQuery.data.dues.outstandingDues > 0
    ? financeStatementQuery.data.dues.feeKinds.filter((fee) => fee.balance > 0)
    : []
  const selectedPaymentFeeDue = payableFeeKinds.find((fee) => fee.feeKindId === Number(paymentFeeKindId))
  const selectedPaymentLimit = selectedPaymentFeeDue && financeStatementQuery.data
    ? Math.min(selectedPaymentFeeDue.balance, financeStatementQuery.data.dues.outstandingDues)
    : undefined

  const closePanel = () => {
    setPanel(null)
    setDraft(null)
    setErrors({})
    setFormError(null)
  }

  const openPanel = (next: Exclude<Panel, null>) => {
    if (!detailQuery.data) return
    setDraft(
      draftFromRecord({
        student: detailQuery.data.student,
        family: detailQuery.data.family,
        enrollment: selectedEnrollment
          ? {
              rollNumber: selectedEnrollment.rollNumber,
              concessionAmount: selectedEnrollment.concessionAmount,
              concessionReason: selectedEnrollment.concessionReason,
              concessionFrequency: selectedEnrollment.concessionFrequency,
            }
          : undefined,
      }),
    )
    setErrors({})
    setFormError(null)
    setPanel(next)
  }

  const openPaymentPanel = () => {
    const firstDue = payableFeeKinds[0]
    const defaultKind = firstDue ? String(firstDue.feeKindId) : ""
    setPaymentFeeKindId(defaultKind)
    const totalDue = financeStatementQuery.data?.dues.outstandingDues ?? 0
    setPaymentAmount(firstDue ? String(Math.min(firstDue.balance, totalDue)) : "")
    setPaymentPaidOn(todayIso())
    setPaymentMode("cash")
    setPaymentReceiptNumber("")
    setPaymentRemarks("")
    setPaymentError(null)
    setPanel("payment")
  }

  const openConcessionPanel = () => {
    setConcessionAmountInput(String(selectedEnrollment?.concessionAmount ?? "0"))
    setConcessionFrequencyInput(selectedEnrollment?.concessionFrequency ?? "monthly")
    setConcessionReasonInput(selectedEnrollment?.concessionReason ?? "")
    setConcessionError(null)
    setPanel("concession")
  }

  const focusField = (field: string) => {
    const input = document.getElementById(`panel-${field}`)
    input?.scrollIntoView({ block: "nearest", inline: "nearest" })
    input?.focus()
  }

  const focusFirstError = (nextErrors: FieldErrors) => {
    const field = firstErrorField(nextErrors)
    if (field) focusField(field)
  }

  const studentMutation = useMutation({
    mutationFn: () => {
      if (!draft) throw new Error("Nothing to save")
      return updateStudent(studentId, buildStudentPayload(draft))
    },
    onSuccess: () => {
      closePanel()
      void queryClient.invalidateQueries({ queryKey: ["student", studentId] })
      void queryClient.invalidateQueries({ queryKey: ["students"] })
    },
    onError: (error) => {
      const issues = issuesFromError(error)
      setErrors(issues.fields)
      setFormError(issues.formError ?? null)
    },
  })

  const familyMutation = useMutation({
    mutationFn: () => {
      if (!draft || !detailQuery.data) throw new Error("Nothing to save")
      return updateFamily(detailQuery.data.family.id, buildFamilyPayload(draft))
    },
    onSuccess: () => {
      closePanel()
      void queryClient.invalidateQueries({ queryKey: ["student", studentId] })
    },
    onError: (error) => {
      const issues = issuesFromError(error)
      setErrors(issues.fields)
      setFormError(issues.formError ?? null)
    },
  })

  const enrollmentMutation = useMutation({
    mutationFn: () => {
      if (!draft || !selectedEnrollment) throw new Error("Nothing to save")
      return updateEnrollment(selectedEnrollment.id, buildEnrollmentPayload(draft))
    },
    onSuccess: () => {
      closePanel()
      void queryClient.invalidateQueries({ queryKey: ["student-enrollments", studentId] })
      void queryClient.invalidateQueries({ queryKey: ["class-roster"] })
    },
    onError: (error) => {
      const issues = issuesFromError(error)
      setErrors(issues.fields)
      setFormError(issues.formError ?? null)
    },
  })

  const discontinueMutation = useMutation({
    mutationFn: () => {
      if (!discontinueDraft) throw new Error("Nothing to discontinue")
      return discontinueEnrollment(selectedEnrollment!.id, {
        discontinuationDate: discontinueDraft.discontinuationDate,
        reason: discontinueDraft.reason.trim(),
        remarks: discontinueDraft.remarks.trim() || undefined,
        duesCleared: discontinueDraft.duesCleared,
      })
    },
    onSuccess: () => {
      setDiscontinuePanel(false)
      setDiscontinueDraft(null)
      setDiscontinueErrors({})
      setDiscontinueFormError(null)
      void queryClient.invalidateQueries({ queryKey: ["student-enrollments", studentId] })
      void queryClient.invalidateQueries({ queryKey: ["class-roster"] })
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error) => {
      setDiscontinueFormError(error instanceof Error ? error.message : "Failed to discontinue enrollment.")
    },
  })

  const paymentMutation = useMutation({
    mutationFn: () =>
      createPayment({
        enrollmentId: selectedEnrollment!.id,
        feeKindId: Number(paymentFeeKindId),
        amount: Number(paymentAmount),
        paidOn: paymentPaidOn,
        paymentMode,
        receiptNumber: paymentReceiptNumber.trim() || undefined,
        remarks: paymentRemarks.trim() || undefined,
      }),
    onSuccess: () => {
      closePanel()
      void queryClient.invalidateQueries({ queryKey: ["finance-statement", selectedEnrollment?.id] })
      void queryClient.invalidateQueries({ queryKey: ["student-enrollments", studentId] })
      void queryClient.invalidateQueries({ queryKey: ["finance-dashboard"] })
    },
    onError: (err: unknown) => {
      setPaymentError(err instanceof Error ? err.message : "Failed to record payment")
    },
  })

  const concessionMutation = useMutation({
    mutationFn: () =>
      updateConcession(selectedEnrollment!.id, {
        amount: Number(concessionAmountInput || 0),
        frequency: concessionFrequencyInput,
        reason: concessionReasonInput.trim(),
      }),
    onSuccess: () => {
      closePanel()
      void queryClient.invalidateQueries({ queryKey: ["finance-statement", selectedEnrollment?.id] })
      void queryClient.invalidateQueries({ queryKey: ["student-enrollments", studentId] })
      void queryClient.invalidateQueries({ queryKey: ["finance-dashboard"] })
    },
    onError: (err: unknown) => {
      setConcessionError(err instanceof Error ? err.message : "Failed to update concession")
    },
  })

  const deleteConcessionMutation = useMutation({
    mutationFn: () => deleteConcession(selectedEnrollment!.id),
    onSuccess: () => {
      closePanel()
      void queryClient.invalidateQueries({ queryKey: ["finance-statement", selectedEnrollment?.id] })
      void queryClient.invalidateQueries({ queryKey: ["student-enrollments", studentId] })
      void queryClient.invalidateQueries({ queryKey: ["finance-dashboard"] })
    },
    onError: (err: unknown) => {
      setConcessionError(err instanceof Error ? err.message : "Failed to remove concession")
    },
  })

  const createNoteMutation = useMutation({
    mutationFn: () => createStudentNote(studentId, noteDialogText),
    onSuccess: () => {
      setNoteDialogText("")
      setNoteDialogOpen(false)
      setNoteError(null)
      void queryClient.invalidateQueries({ queryKey: ["student-notes", studentId] })
    },
    onError: (err: unknown) => {
      setNoteError(err instanceof Error ? err.message : "Failed to add note")
    },
  })

  const updateNoteMutation = useMutation({
    mutationFn: () => updateStudentNote(studentId, noteDialogNoteId!, noteDialogText),
    onSuccess: () => {
      setNoteDialogText("")
      setNoteDialogNoteId(null)
      setNoteDialogOpen(false)
      setNoteError(null)
      void queryClient.invalidateQueries({ queryKey: ["student-notes", studentId] })
    },
    onError: (err: unknown) => {
      setNoteError(err instanceof Error ? err.message : "Failed to update note")
    },
  })

  const deleteNoteMutation = useMutation({
    mutationFn: () => deleteStudentNote(studentId, noteIdToDelete!),
    onSuccess: () => {
      setNoteIdToDelete(null)
      setNoteDialogOpen(false)
      setNoteError(null)
      void queryClient.invalidateQueries({ queryKey: ["student-notes", studentId] })
    },
    onError: (err: unknown) => {
      setNoteError(err instanceof Error ? err.message : "Failed to delete note")
    },
  })

  const [noteIdToDelete, setNoteIdToDelete] = useState<number | null>(null)

  const handleAddNote = () => {
    if (!noteDialogText.trim()) return
    setNoteDialogMode("create")
    createNoteMutation.mutate()
  }

  const handleEditNote = () => {
    if (!noteDialogText.trim() || noteDialogNoteId == null) return
    setNoteDialogMode("edit")
    updateNoteMutation.mutate()
  }

  const handleDeleteNote = (noteId: number) => {
    if (!window.confirm("Delete this note?")) return
    setNoteIdToDelete(noteId)
    deleteNoteMutation.mutate()
  }

  if (detailQuery.isLoading) return <LoadingState label="Loading student..." />
  if (detailQuery.error instanceof Error) return <Alert tone="error">{detailQuery.error.message}</Alert>
  if (!detailQuery.data) return <EmptyState title="Student not found">The record may have been removed.</EmptyState>

  const { student, family, siblings } = detailQuery.data
  // Editing a field invalidates its error immediately, so the panel never blames a corrected value.
  const setField = (field: keyof StudentDraft, value: string) => {
    setDraft((current) => (current ? { ...current, [field]: value } : current))
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setFormError(null)
  }

  const hiddenIdentifiers = Boolean(draft && hasHiddenIdentifiers(draft))

  const submitStudent = () => {
    if (!draft) return
    const nextErrors = validateStudentFields(draft)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      focusFirstError(nextErrors)
      return
    }
    setErrors({})
    studentMutation.mutate()
  }

  const submitFamily = () => {
    if (!draft) return
    const nextErrors = validateFamilyFields(draft)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      focusFirstError(nextErrors)
      return
    }
    setErrors({})
    familyMutation.mutate()
  }

  const submitEnrollment = () => {
    if (!draft) return
    const nextErrors = validateEnrollmentFields(draft, "update")
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      focusFirstError(nextErrors)
      return
    }
    setErrors({})
    enrollmentMutation.mutate()
  }

  const panelSaving =
    studentMutation.isPending || familyMutation.isPending || enrollmentMutation.isPending || discontinueMutation.isPending

  return (
    <div>
      <Link
        to="/students"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-600 hover:text-teal-800"
      >
        <ArrowLeft aria-hidden className="h-4 w-4" />
        Students
      </Link>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.01em] text-slate-900">{student.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[13px] text-slate-600">
            <span className="tnum font-medium">{student.admissionNumber}</span>
            {selectedEnrollment ? (
              <>
                <span aria-hidden className="h-3.5 w-px bg-slate-300" />
                <span>{classTitle(selectedEnrollment.grade, selectedEnrollment.section)}</span>
                <span aria-hidden className="h-3.5 w-px bg-slate-300" />
                <span className="tnum">Roll {selectedEnrollment.rollNumber ?? "—"}</span>
                <span aria-hidden className="h-3.5 w-px bg-slate-300" />
                <span>{selectedEnrollment.academicYear}</span>
              </>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => openPanel("student")}>
            <Pencil aria-hidden className="h-4 w-4" />
            Edit student
          </Button>
          <Button variant="outline" onClick={() => openPanel("family")}>
            Edit family
          </Button>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-5 border-b border-slate-200">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? "page" : undefined}
            className={cn(
              "-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 text-[13px]",
              tab === item.id
                ? "border-teal-700 font-semibold text-teal-800"
                : "border-transparent font-medium text-slate-600 hover:text-slate-900",
            )}
          >
            {item.label}
            {item.id === "enrollments" ? (
              <span className="tnum rounded-full bg-slate-100 px-1.5 text-[11px] font-medium text-slate-600">
                {enrollments.length}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "enrollments" ? (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_448px]">
          {/* Left column: enrollment table + movement history */}
          <div className="lg:col-start-1 lg:col-end-2">
            {enrollmentsQuery.isLoading ? (
              <LoadingState label="Loading enrollments..." />
            ) : enrollmentsQuery.error instanceof Error ? (
              <Alert tone="error">{enrollmentsQuery.error.message}</Alert>
            ) : enrollments.length === 0 ? (
              <EmptyState title="No enrollments yet">This student is not placed in a class for any year.</EmptyState>
            ) : (
              <>
                <Table
                  footer={
                    <p className="flex items-center gap-2.5 text-[12px]">
                      <span className="tnum text-slate-500">
                        {enrollments.length} {enrollments.length === 1 ? "enrollment" : "enrollments"}
                      </span>
                      <span aria-hidden className="h-3 w-px bg-slate-200" />
                      <span className="text-slate-500">Admitted {formatDate(student.dateOfAdmission)}</span>
                    </p>
                  }
                >
                  <THead>
                    <Th>Academic year</Th>
                    <Th>Class</Th>
                    <Th className="w-16">Roll</Th>
                    <Th className="w-32">Status</Th>
                    <Th className="w-32">Concession</Th>
                  </THead>
                  <TBody>
                    {enrollments.map((enrollment) => {
                      const isSelected = enrollment.id === selectedEnrollment?.id
                      return (
                        <tr
                          key={enrollment.id}
                          className={cn("cursor-pointer", isSelected ? "bg-teal-50/70" : "hover:bg-slate-50/80")}
                          onClick={() => setPreferredEnrollmentId(enrollment.id)}
                        >
                          <Td className="tnum font-medium text-slate-900">{enrollment.academicYear}</Td>
                          <Td>{classTitle(enrollment.grade, enrollment.section)}</Td>
                          <Td className="tnum">{enrollment.rollNumber ?? "—"}</Td>
                          <Td>
                            <Badge tone={statusTone(enrollment.status)} dot>
                              {enrollment.status}
                            </Badge>
                          </Td>
                          <Td className="tnum">
                            {enrollment.concessionAmount > 0 ? formatCurrency(enrollment.concessionAmount) : "—"}
                          </Td>
                        </tr>
                      )
                    })}
                  </TBody>
                </Table>

                {movements.length > 0 && (
                  <Card className="mt-4">
                    <CardHeader title="Movement history" />
                    <div className="px-4 py-4">
                      <Table>
                        <THead>
                          <Th>Date</Th>
                          <Th>Type</Th>
                          <Th>From</Th>
                          <Th>To</Th>
                          <Th>Roll</Th>
                          <Th>Note</Th>
                        </THead>
                        <TBody>
                          {movements.map((m: MovementView) => (
                            <tr key={m.id} className="text-[13px]">
                              <Td className="tnum">{formatDate(m.movementDate)}</Td>
                              <Td>
                                <Badge tone="info">
                                  {m.movementType}
                                </Badge>
                              </Td>
                              <Td className="tnum">
                                {classTitle(m.fromGrade, m.fromSection)} · Roll {m.fromRollNumber}
                              </Td>
                              <Td className="tnum">
                                {classTitle(m.toGrade, m.toSection)} · Roll {m.toRollNumber}
                              </Td>
                              <Td className="tnum">
                                {m.fromRollNumber} → {m.toRollNumber}
                              </Td>
                              <Td className="text-slate-600">{m.reason}</Td>
                            </tr>
                          ))}
                        </TBody>
                      </Table>
                    </div>
                  </Card>
                )}
              </>
            )}
          </div>

          {/* Right column: enrollment details card */}
          <div className="lg:col-start-2 lg:col-end-3">
            {selectedEnrollment ? (
              <Card className="p-0">
                <CardHeader
                  title="Enrollment"
                  aside={<span className="tnum text-[12px] text-slate-500">{selectedEnrollment.academicYear}</span>}
                />
                <div className="px-4 py-4">
                  <p className="text-[15px] font-semibold leading-6 text-slate-900">{student.name}</p>
                  <p className="tnum mt-0.5 text-[12px] text-slate-500">{student.admissionNumber}</p>
                  <dl className="mt-4 space-y-2.5 text-[13px]">
                    <Row label="Academic year" value={selectedEnrollment.academicYear} mono />
                    <Row label="Class" value={classTitle(selectedEnrollment.grade, selectedEnrollment.section)} />
                    <Row label="Roll number" value={selectedEnrollment.rollNumber ?? "—"} mono />
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-500">Status</dt>
                      <dd>
                        <Badge tone={statusTone(selectedEnrollment.status)} dot>
                          {selectedEnrollment.status}
                        </Badge>
                      </dd>
                    </div>
                  </dl>
                </div>
                <footer className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-4 py-3">
                  <Button size="sm" onClick={() => openPanel("enrollment")}>
                    <Pencil aria-hidden className="h-3.5 w-3.5" />
                    Edit enrollment
                  </Button>
                  {selectedEnrollment.status.toLowerCase() === "active" ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setDiscontinuePanel(true)
                        setDiscontinueDraft({ discontinuationDate: "", reason: "", remarks: "", duesCleared: false })
                        setDiscontinueErrors({})
                        setDiscontinueFormError(null)
                      }}
                      disabled={discontinueMutation.isPending}
                    >
                      {discontinueMutation.isPending ? "Discontinuing..." : "Discontinue"}
                    </Button>
                  ) : null}
                  <Link
                    to={`/classes/${selectedEnrollment.classId}?yearId=${selectedEnrollment.academicYearId}`}
                    className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-slate-700 shadow-xs hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
                  >
                    Open class roster
                  </Link>
                </footer>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === "details" ? (
        <Card className="mt-4">
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Info label="Gender" value={student.gender} />
            <Info label="Date of birth" value={formatDate(student.dateOfBirth)} />
            <Info label="Category" value={student.category} />
            <Info label="Religion" value={student.religion} />
            <Info label="Date of admission" value={formatDate(student.dateOfAdmission)} />
            <Info label="Email" value={student.email ?? "—"} />
          </div>

          <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Identifiers</h3>
          <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {/* Aadhaar number with eye toggle */}
<div className="flex items-center gap-2">
  <AadhaarCell
    value={student.aadhaarNumber}
    revealed={revealedAadhaar}
    onToggle={() => setRevealedAadhaar((prev) => !prev)}
  />
</div>
            <Info label="Aadhaar Shila" value={maskIdentifier(student.aadhaarShilaNumber)} mono />
            <Info label="PEN" value={student.penNumber} mono />
            <Info label="Admission number" value={student.admissionNumber} mono />
          </div>

          <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Remarks</h3>
          <p className="mt-2 text-[13px] text-slate-700">{student.remarks ?? "—"}</p>
        </Card>
      ) : null}

      {tab === "family" ? (
        <Card className="mt-4">
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Info label="Father" value={family.fatherName} />
            <Info label="Mother" value={family.motherName} />
            <Info label="Contact" value={family.contactNumber} mono />
            <Info label="Alternate" value={family.alternateContactNumber ?? "—"} mono />
          </div>
          <div className="mt-5">
            <Info label="Address" value={family.address} />
          </div>

          <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Siblings</h3>
          {siblings.length === 0 ? (
            <p className="mt-2 text-[13px] text-slate-500">No other students share this family record.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {siblings.map((sibling) => (
                <li key={sibling.id} className="text-[13px]">
                  <Link to={`/students/${sibling.id}`} className="font-medium text-teal-800 hover:underline">
                    {sibling.name}
                  </Link>
                  <span className="tnum ml-2 text-slate-500">{sibling.admissionNumber}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-[11px] text-slate-400">Shared family record. Edits apply to every sibling.</p>
        </Card>
      ) : null}

      {tab === "fees" ? (
        <div className="mt-4">
          {!selectedEnrollment ? (
            <EmptyState title="Select an enrollment">Choose an enrollment from the history to view fee details.</EmptyState>
          ) : (
            <Card>
              <CardHeader
                title="Fee details"
                  aside={
                    <div className="flex items-center gap-2">
                      <Select
                        value={selectedEnrollment.academicYearId}
                        onChange={(event) => {
                          const match = enrollments.find((item) => item.academicYearId === Number(event.target.value))
                          if (match) setPreferredEnrollmentId(match.id)
                        }}
                        className="h-8 w-auto text-[12px]"
                        aria-label="Academic year"
                      >
                        {enrollments.map((item) => (
                          <option key={item.id} value={item.academicYearId}>{item.academicYear}</option>
                        ))}
                      </Select>
                      <Button variant="outline" size="sm" onClick={() => financeStatementQuery.refetch()} disabled={financeStatementQuery.isFetching} title="Refresh fee statement">
                        <RefreshCw className={cn("mr-1 h-3.5 w-3.5", financeStatementQuery.isFetching && "animate-spin")} />
                      </Button>
                      <Button variant="outline" size="sm" onClick={openPaymentPanel}>
                        <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                        Record payment
                      </Button>
                      <Button variant="outline" size="sm" onClick={openConcessionPanel}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Concession
                      </Button>
                    </div>
                  }
              />
              {currentMonthMovements.length > 0 && (
                <div className="mt-3">
                  <Alert tone="info">
                    This student was internally moved to a new class this month. The new class&rsquo;s fee structure will be applied starting next month. Current month charges remain at the previous class&rsquo;s rate.
                  </Alert>
                </div>
              )}
              <div className="px-4 py-4">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Transport fee</h3>
                <div className="mt-2 grid gap-x-8 gap-y-2 rounded-lg bg-slate-50 px-3 py-3 sm:grid-cols-3">
                  <Info label="Route" value={currentRouteAssignment ? (assignedRoute?.name ?? `Route ${currentRouteAssignment.routeId}`) : "No route assigned"} />
                  <Info label="Monthly fare" value={currentRouteAssignment ? (assignedFare ? formatCurrency(assignedFare.monthlyFare) : "Fare not set for this academic year") : "—"} />
                  {currentRouteAssignment ? <Info label="Route start date" value={formatDate(currentRouteAssignment.startDate)} /> : null}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">Transport fares are included in total charges and the dues breakdown below.</p>

                <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Class fee structure</h3>
                {feeStructuresQuery.isLoading ? (
                  <div className="mt-3"><LoadingState label="Loading class fees..." /></div>
                ) : feeStructuresQuery.error instanceof Error ? (
                  <div className="mt-3"><Alert tone="error">{feeStructuresQuery.error.message}</Alert></div>
                ) : (feeStructuresQuery.data ?? []).length === 0 ? (
                  <p className="mt-2 text-[13px] text-slate-500">No fee structures are configured for this class and academic year.</p>
                ) : (
                  <div className="mt-2 divide-y divide-slate-100">
                    {(feeStructuresQuery.data ?? []).map((fee) => {
                      const frequency = feeKindsQuery.data?.find((kind) => kind.id === fee.feeKindId)?.frequency
                      return (
                        <div key={fee.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                          <div>
                            <p className="font-medium text-slate-800">{fee.feeKindName}</p>
                            <p className="text-[11px] text-slate-500">{frequency ?? "Fee"}</p>
                          </div>
                          <span className="tnum font-medium text-slate-900">{formatCurrency(fee.amount)}</span>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div className="mt-6 flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-slate-500">Previous balance</span>
                  <span className={cn("tnum font-medium", (previousBalanceQuery.data?.remaining ?? 0) > 0 ? "text-rose-600" : "text-slate-900")}>
                    {formatCurrency(previousBalanceQuery.data?.remaining ?? 0)}
                  </span>
                </div>


                {financeStatementQuery.data ? (
                  <>
                    {financeStatementQuery.data.dues.feeKinds.length > 0 && (
                      <>
                        <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Fee totals by type</h3>
                        <div className="mt-3 overflow-x-auto">
                          <Table>
                            <THead><Th>Fee</Th><Th className="text-right">Charged</Th><Th className="text-right">Paid</Th><Th className="text-right">Concession</Th><Th className="text-right">Remaining due</Th></THead>
                            <TBody>
                          {financeStatementQuery.data.dues.feeKinds.map((feeKind) => (
                            <tr key={feeKind.feeKindId}>
                              <Td className="font-medium">{feeKind.feeKindName}</Td>
                              <Td className="tnum text-right">{formatCurrency(feeKind.totalCharges)}</Td>
                              <Td className="tnum text-right">{formatCurrency(feeKind.totalPayments)}</Td>
                              <Td className="tnum text-right">{formatCurrency(feeKind.concessionAmount)}</Td>
                              <Td className="tnum text-right font-medium">{formatCurrency(Math.max(0, feeKind.balance))}</Td>
                            </tr>
                          ))}
                            </TBody>
                          </Table>
                        </div>
                      </>
                    )}

                    <dl className="mt-6 space-y-2.5 text-[13px]">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500">Paid amount</dt>
                        <dd className="tnum font-medium text-slate-900">{formatCurrency(financeStatementQuery.data.dues.totalPayments)}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500">Concession</dt>
                        <dd className="tnum font-medium text-slate-900">
                          {formatCurrency(financeStatementQuery.data.dues.concessionAmount)}
                          {financeStatementQuery.data.dues.concessionAmount > 0 && selectedEnrollment.concessionFrequency ? (
                            <span className="ml-2 text-[11px] text-slate-400">({concessionFrequencyLabel(selectedEnrollment.concessionFrequency)})</span>
                          ) : null}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500">Due</dt>
                        <dd className={cn("tnum font-medium", financeStatementQuery.data.dues.outstandingDues > 0 ? "text-rose-600" : "text-emerald-600")}>
                          {formatCurrency(financeStatementQuery.data.dues.outstandingDues)}
                        </dd>
                      </div>
                    </dl>

                    <h3 className="mt-6 border-t border-slate-200 pt-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Charge ledger</h3>
                    {financeStatementQuery.data.charges.length === 0 ? (
                      <p className="mt-2 text-[13px] text-slate-500">No charges have been posted to this enrollment.</p>
                    ) : (
                      <div className="mt-2 overflow-x-auto">
                          <Table>
                            <THead><Th>Date</Th><Th>Fee</Th><Th>Reference</Th><Th className="text-right">Amount</Th></THead>
                            <TBody>
                              {financeStatementQuery.data.charges.map((charge) => {
                                const feeKind = feeKindsQuery.data?.find((kind) => kind.id === charge.feeKindId)
                                const isMonthly = /month/i.test(feeKind?.frequency ?? "")
                                return (
                                  <tr key={charge.id}>
                                    <Td className="tnum">{formatDate(charge.chargeDate)}</Td>
                                    <Td>{charge.feeKindName}</Td>
                                    <Td className="flex flex-col gap-1">
                                      <span className="font-medium text-slate-700">
                                        {isMonthly
                                          ? `${charge.feeKindName} charge for ${formatMonthYear(charge.chargeDate)}`
                                          : `${charge.feeKindName} charge for ${selectedEnrollment?.academicYear}`}
                                      </span>
                                    </Td>
                                    <Td className="tnum text-right font-medium">{formatCurrency(charge.amount)}</Td>
                                  </tr>
                                );
                              })}
                            </TBody>
                          </Table>
                      </div>
                    )}
                  </>
                ) : financeStatementQuery.isLoading ? (
                  <div className="mt-6 border-t border-slate-200 pt-5">
                    <LoadingState label="Loading fee information..." />
                  </div>
                ) : financeStatementQuery.error instanceof Error ? (
                  <div className="mt-6 border-t border-slate-200 pt-5">
                    <Alert tone="error">{financeStatementQuery.error.message}</Alert>
                  </div>
                ) : null}
              </div>
            </Card>
          )}
        </div>
      ) : null}

      {tab === "notes" ? (
        <div className="mt-4">
          {notesQuery.isLoading ? (
            <LoadingState label="Loading notes..." />
          ) : notesQuery.error instanceof Error ? (
            <Alert tone="error">{notesQuery.error.message}</Alert>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  Notes ({notes.length})
                </h3>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => {
                    setNoteDialogMode("create")
                    setNoteDialogNoteId(null)
                    setNoteDialogText("")
                    setNoteError(null)
                    setNoteDialogOpen(true)
                  }}
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add note
                </Button>
              </div>
              {noteError ? (
                <Alert tone="error">{noteError}</Alert>
              ) : null}
              {notes.length === 0 ? (
                <p className="text-[13px] text-slate-500">No notes yet. Add a note to keep track of anything about this student.</p>
              ) : (
                <Table>
                  <THead>
                    <Th>Date</Th>
                    <Th>Note</Th>
                    <Th className="w-48">Added by</Th>
                    <Th className="w-32">
                      <span className="sr-only">Actions</span>
                    </Th>
                  </THead>
                  <TBody>
                    {notes.map((note) => (
                      <tr key={note.id} className="text-[13px]">
                        <Td className="tnum text-slate-500">{formatDateTime(note.createdAt)}</Td>
                        <Td className="whitespace-pre-wrap break-words">
                          <span
                            className="cursor-pointer hover:text-teal-800 underline-offset-4 hover:underline"
                            onClick={() => {
                              setNoteDialogMode("view")
                              setNoteDialogNoteId(note.id)
                              setNoteDialogText(note.note)
                              setNoteError(null)
                              setNoteDialogOpen(true)
                            }}
                          >
                            {note.note}
                          </span>
                        </Td>
                        <Td className="text-slate-600">{note.createdByName ?? "—"}</Td>
                        <Td className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setNoteDialogMode("edit")
                              setNoteDialogNoteId(note.id)
                              setNoteDialogText(note.note)
                              setNoteError(null)
                              setNoteDialogOpen(true)
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeleteNote(note.id)}
                          >
                            Delete
                          </Button>
                        </Td>
                      </tr>
                    ))}
                  </TBody>
                </Table>
              )}
              <Dialog open={noteDialogOpen} onOpenChange={(open: boolean) => setNoteDialogOpen(open)}>
                <DialogPortal>
                  <DialogBackdrop className="bg-slate-900/40" />
                  <DialogViewport className="p-1 sm:p-3">
                    <DialogPopup
                      className="rounded-xl border border-slate-200 bg-white shadow-xl max-w-md w-full"
                      style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}
                    >
                      {noteDialogMode === "create" ? (
                        <>
                          <DialogHeader title="Add note" />
                          <div className="px-5 py-4">
                            <Textarea
                              placeholder="Add a note..."
                              value={noteDialogText}
                              onChange={(event) => setNoteDialogText(event.target.value)}
                              rows={4}
                              className="w-full"
                            />
                          </div>
                          <DialogFooter>
                            <Button variant="outline" size="sm" onClick={() => setNoteDialogOpen(false)}>
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              disabled={!noteDialogText.trim()}
                              onClick={handleAddNote}
                            >
                              Save
                            </Button>
                          </DialogFooter>
                        </>
                      ) : noteDialogMode === "view" ? (
                        <>
                          <DialogHeader title="Note" />
                          <div className="px-5 py-4">
                            <p className="whitespace-pre-wrap break-words text-slate-700">{noteDialogText}</p>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" size="sm" onClick={() => setNoteDialogOpen(false)}>
                              Close
                            </Button>
                          </DialogFooter>
                        </>
                      ) : (
                        <>
                          <DialogHeader title="Edit note" />
                          <div className="px-5 py-4">
                            <Textarea
                              placeholder="Edit note..."
                              value={noteDialogText}
                              onChange={(event) => setNoteDialogText(event.target.value)}
                              rows={4}
                              className="w-full"
                            />
                          </div>
                          <DialogFooter>
                            <Button variant="outline" size="sm" onClick={() => setNoteDialogOpen(false)}>
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              disabled={!noteDialogText.trim() || noteDialogNoteId == null}
                              onClick={handleEditNote}
                            >
                              Save changes
                            </Button>
                          </DialogFooter>
                        </>
                      )}
                    </DialogPopup>
                  </DialogViewport>
                </DialogPortal>
              </Dialog>
            </>
          )}
        </div>
      ) : null}

      <SidePanel
        open={panel === "student"}
        title="Edit student"
        subtitle={student.admissionNumber}
        onClose={closePanel}
        footer={
          <>
            <Button onClick={submitStudent} disabled={panelSaving || hiddenIdentifiers}>
              {studentMutation.isPending ? "Saving..." : "Save student"}
            </Button>
            <Button variant="outline" onClick={closePanel}>
              Cancel
            </Button>
          </>
        }
      >
        <PanelErrors errors={errors} onSelect={focusField} formError={formError} />
        {hiddenIdentifiers ? (
          <div className="mb-4">
            <Alert tone="warning" title="Aadhaar number is hidden for your role">
              The student details cannot be saved until a user with Aadhaar access updates this record.
            </Alert>
          </div>
        ) : null}
        {draft ? (
          <div className="space-y-3">
            <PanelField label="Admission number" field="admissionNumber" required>
              <Input
                id="panel-admissionNumber"
                value={draft.admissionNumber}
                onChange={(event) => setField("admissionNumber", event.target.value)}
                aria-invalid={Boolean(errors.admissionNumber)}
                className={errors.admissionNumber ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Full name" field="name" required>
              <Input
                id="panel-name"
                value={draft.name}
                onChange={(event) => setField("name", event.target.value)}
                aria-invalid={Boolean(errors.name)}
                className={errors.name ? "border-rose-400" : undefined}
              />
            </PanelField>
            <div className="grid grid-cols-2 gap-3">
              <PanelField label="Date of birth" field="dateOfBirth" required>
                <DateInput
                  id="panel-dateOfBirth"
                  value={draft.dateOfBirth}
                  onChange={(value) => setField("dateOfBirth", value)}
                  aria-invalid={Boolean(errors.dateOfBirth)}
                  className={errors.dateOfBirth ? "border-rose-400" : undefined}
                />
              </PanelField>
              <PanelField label="Admitted on" field="dateOfAdmission" required>
                <DateInput
                  id="panel-dateOfAdmission"
                  value={draft.dateOfAdmission}
                  onChange={(value) => setField("dateOfAdmission", value)}
                  aria-invalid={Boolean(errors.dateOfAdmission)}
                  className={errors.dateOfAdmission ? "border-rose-400" : undefined}
                />
              </PanelField>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <PanelField label="Gender" field="gender">
                <Select
                  id="panel-gender"
                  value={draft.gender}
                  onChange={(event) => setField("gender", event.target.value)}
                >
                  {GENDERS.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
              </PanelField>
              <PanelField label="Religion" field="religion">
                <Select
                  id="panel-religion"
                  value={draft.religion}
                  onChange={(event) => setField("religion", event.target.value)}
                >
                  {RELIGIONS.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
              </PanelField>
            </div>
            <PanelField label="Category" field="category" required>
              <Select
                id="panel-category"
                value={draft.category}
                onChange={(event) => setField("category", event.target.value)}
                aria-invalid={Boolean(errors.category)}
                className={errors.category ? "border-rose-400" : undefined}
              >
                <option value="">Select category</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
            </PanelField>
            <PanelField label="Aadhaar number" field="aadhaarNumber" required>
              <Input
                id="panel-aadhaarNumber"
                value={draft.aadhaarNumber}
                onChange={(event) => setField("aadhaarNumber", event.target.value)}
                inputMode="numeric"
                readOnly={isMaskedValue(draft.aadhaarNumber)}
                aria-invalid={Boolean(errors.aadhaarNumber)}
                className={cn(
                  errors.aadhaarNumber ? "border-rose-400" : undefined,
                  isMaskedValue(draft.aadhaarNumber) && "bg-slate-50 text-slate-500",
                )}
              />
            </PanelField>
            <PanelField label="Aadhaar Shila" field="aadhaarShilaNumber">
              <Input
                id="panel-aadhaarShilaNumber"
                value={draft.aadhaarShilaNumber}
                onChange={(event) => setField("aadhaarShilaNumber", event.target.value)}
                readOnly={isMaskedValue(draft.aadhaarShilaNumber)}
                aria-invalid={Boolean(errors.aadhaarShilaNumber)}
                className={cn(
                  errors.aadhaarShilaNumber ? "border-rose-400" : undefined,
                  isMaskedValue(draft.aadhaarShilaNumber) && "bg-slate-50 text-slate-500",
                )}
              />
            </PanelField>
            <PanelField label="PEN" field="penNumber" required>
              <Input
                id="panel-penNumber"
                value={draft.penNumber}
                onChange={(event) => setField("penNumber", event.target.value)}
                aria-invalid={Boolean(errors.penNumber)}
                className={errors.penNumber ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Email" field="email">
              <Input
                id="panel-email"
                type="email"
                value={draft.email}
                onChange={(event) => setField("email", event.target.value)}
                aria-invalid={Boolean(errors.email)}
                className={errors.email ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Remarks" field="remarks">
              <Textarea
                id="panel-remarks"
                value={draft.remarks}
                onChange={(event) => setField("remarks", event.target.value)}
              />
            </PanelField>
          </div>
        ) : null}
      </SidePanel>

      <SidePanel
        open={panel === "family"}
        title="Edit family"
        subtitle="Shared with every sibling"
        onClose={closePanel}
        footer={
          <>
            <Button onClick={submitFamily} disabled={panelSaving}>
              {familyMutation.isPending ? "Saving..." : "Save family"}
            </Button>
            <Button variant="outline" onClick={closePanel}>
              Cancel
            </Button>
          </>
        }
      >
        <PanelErrors errors={errors} onSelect={focusField} formError={formError} />
        {draft ? (
          <div className="space-y-3">
            <PanelField label="Father's name" field="fatherName" required>
              <Input
                id="panel-fatherName"
                value={draft.fatherName}
                onChange={(event) => setField("fatherName", event.target.value)}
                aria-invalid={Boolean(errors.fatherName)}
                className={errors.fatherName ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Mother's name" field="motherName" required>
              <Input
                id="panel-motherName"
                value={draft.motherName}
                onChange={(event) => setField("motherName", event.target.value)}
                aria-invalid={Boolean(errors.motherName)}
                className={errors.motherName ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Contact number" field="contactNumber" required>
              <Input
                id="panel-contactNumber"
                value={draft.contactNumber}
                onChange={(event) => setField("contactNumber", event.target.value)}
                inputMode="numeric"
                maxLength={10}
                aria-invalid={Boolean(errors.contactNumber)}
                className={errors.contactNumber ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Alternate contact" field="alternateContactNumber">
              <Input
                id="panel-alternateContactNumber"
                value={draft.alternateContactNumber}
                onChange={(event) => setField("alternateContactNumber", event.target.value)}
                inputMode="numeric"
                maxLength={10}
                aria-invalid={Boolean(errors.alternateContactNumber)}
                className={errors.alternateContactNumber ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Address" field="address" required>
              <Textarea
                id="panel-address"
                value={draft.address}
                onChange={(event) => setField("address", event.target.value)}
                aria-invalid={Boolean(errors.address)}
                className={errors.address ? "border-rose-400" : undefined}
              />
            </PanelField>
            {siblings.length > 0 ? (
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  Shared family record
                </p>
                <p className="mt-1.5 text-[12px] text-slate-600">
                  {siblings.map((sibling) => sibling.name).join(", ")}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </SidePanel>

      <SidePanel
        open={panel === "enrollment"}
        title="Edit enrollment"
        subtitle={selectedEnrollment ? `${classTitle(selectedEnrollment.grade, selectedEnrollment.section)} · ${selectedEnrollment.academicYear}` : undefined}
        onClose={closePanel}
        footer={
          <>
            <Button onClick={submitEnrollment} disabled={panelSaving}>
              {enrollmentMutation.isPending ? "Saving..." : "Save enrollment"}
            </Button>
            <Button variant="outline" onClick={closePanel}>
              Cancel
            </Button>
          </>
        }
      >
        <PanelErrors errors={errors} onSelect={focusField} formError={formError} />
        {draft ? (
          <div className="space-y-3">
            <PanelField label="Roll number" field="rollNumber" required>
              <Input
                id="panel-rollNumber"
                type="number"
                min={1}
                value={draft.rollNumber}
                onChange={(event) => setField("rollNumber", event.target.value)}
                aria-invalid={Boolean(errors.rollNumber)}
                className={errors.rollNumber ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Concession amount" field="concessionAmount">
              <Input
                id="panel-concessionAmount"
                type="number"
                min={0}
                step="0.01"
                value={draft.concessionAmount}
                onChange={(event) => setField("concessionAmount", event.target.value)}
                aria-invalid={Boolean(errors.concessionAmount)}
                className={errors.concessionAmount ? "border-rose-400" : undefined}
              />
            </PanelField>
            <PanelField label="Concession reason" field="concessionReason">
              <Input
                id="panel-concessionReason"
                value={draft.concessionReason}
                onChange={(event) => setField("concessionReason", event.target.value)}
              />
            </PanelField>
            <PanelField label="Concession type" field="concessionFrequency">
              <Select
                id="panel-concessionFrequency"
                value={draft.concessionFrequency}
                onChange={(event) => setField("concessionFrequency", event.target.value)}
              >
                <option value="monthly">Monthly</option>
                <option value="annually">Annually</option>
                <option value="one_time">One-time</option>
              </Select>
            </PanelField>
          </div>
        ) : null}
      </SidePanel>
      <SidePanel
        open={discontinuePanel}
        title="Discontinue enrollment"
        subtitle="Set the discontinuation date and reason. This marks the enrollment as DISCONTINUED."
        onClose={() => {
          setDiscontinuePanel(false)
          setDiscontinueDraft(null)
          setDiscontinueErrors({})
          setDiscontinueFormError(null)
        }}
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDiscontinuePanel(false)
                setDiscontinueDraft(null)
                setDiscontinueErrors({})
                setDiscontinueFormError(null)
              }}
              disabled={discontinueMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (!discontinueDraft) return
                const next: { discontinuationDate?: string; reason?: string } = {}
                if (!discontinueDraft.discontinuationDate) next.discontinuationDate = "Discontinuation date is required"
                if (!discontinueDraft.reason.trim()) next.reason = "Reason is required"
                setDiscontinueErrors(next)
                if (Object.keys(next).length) return
                setDiscontinueFormError(null)
                discontinueMutation.mutate()
              }}
              disabled={discontinueMutation.isPending}
            >
              {discontinueMutation.isPending ? "Discontinuing..." : "Discontinue"}
            </Button>
          </div>
        }
      >
        {discontinueFormError ? (
          <div className="mb-3">
            <Alert tone="error">{discontinueFormError}</Alert>
          </div>
        ) : null}

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!discontinueDraft) return
            const next: { discontinuationDate?: string; reason?: string } = {}
            if (!discontinueDraft.discontinuationDate) next.discontinuationDate = "Discontinuation date is required"
            if (!discontinueDraft.reason.trim()) next.reason = "Reason is required"
            setDiscontinueErrors(next)
            if (Object.keys(next).length) return
            setDiscontinueFormError(null)
            discontinueMutation.mutate()
          }}
        >
          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Discontinuation date
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <DateInput
              id="discontinue-discontinuationDate"
              value={discontinueDraft?.discontinuationDate ?? ""}
              onChange={(value) =>
                setDiscontinueDraft((prev) => (prev ? { ...prev, discontinuationDate: value } : null))
              }
              error={discontinueErrors.discontinuationDate ? discontinueErrors.discontinuationDate : undefined}
              required
            />
            {discontinueErrors.discontinuationDate ? (
              <p className="mt-1 text-[12px] text-rose-600">{discontinueErrors.discontinuationDate}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Reason
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <Textarea
              id="discontinue-reason"
              value={discontinueDraft?.reason ?? ""}
              onChange={(event) =>
                setDiscontinueDraft((prev) => (prev ? { ...prev, reason: event.target.value } : null))
              }
              error={discontinueErrors.reason ? discontinueErrors.reason : undefined}
              required
              rows={3}
            />
            {discontinueErrors.reason ? (
              <p className="mt-1 text-[12px] text-rose-600">{discontinueErrors.reason}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">Remarks</label>
            <Textarea
              id="discontinue-remarks"
              value={discontinueDraft?.remarks ?? ""}
              onChange={(event) =>
                setDiscontinueDraft((prev) => (prev ? { ...prev, remarks: event.target.value } : null))
              }
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
              <input
                type="checkbox"
                checked={discontinueDraft?.duesCleared ?? false}
                onChange={(event) =>
                  setDiscontinueDraft((prev) =>
                    prev ? { ...prev, duesCleared: event.target.checked } : null
                  )
                }
                required
              />
              Dues cleared at exit
            </label>
            <p className="mt-1 text-[11px] text-slate-500">
              If unchecked, pending dues will be fetched from student fee data.
            </p>
          </div>
        </form>
      </SidePanel>

      {/* Payment side panel */}
      <SidePanel
        open={panel === "payment"}
        title="Record payment"
        subtitle={selectedEnrollment ? classTitle(selectedEnrollment.grade, selectedEnrollment.section) : ""}
        onClose={closePanel}
        footer={
          <>
            <Button onClick={() => paymentMutation.mutate()} disabled={paymentMutation.isPending || !selectedPaymentLimit || !paymentAmount || Number(paymentAmount) > selectedPaymentLimit}>
              {paymentMutation.isPending ? "Saving…" : "Save payment"}
            </Button>
            <Button variant="outline" onClick={closePanel}>Cancel</Button>
          </>
        }
      >
        {paymentError ? <div className="mb-4"><Alert tone="error">{paymentError}</Alert></div> : null}
        <div className="space-y-3">
          <PanelField label="Fee type" field="paymentFeeKindId" required>
            <Select id="panel-paymentFeeKindId" value={paymentFeeKindId} onChange={(e) => {
              const nextFeeKindId = e.target.value
              setPaymentFeeKindId(nextFeeKindId)
              const nextDue = payableFeeKinds.find((fee) => fee.feeKindId === Number(nextFeeKindId))
              const totalDue = financeStatementQuery.data?.dues.outstandingDues ?? 0
              setPaymentAmount(nextDue ? String(Math.min(nextDue.balance, totalDue)) : "")
            }}>
              <option value="">{payableFeeKinds.length ? "Select…" : "No fee dues"}</option>
              {payableFeeKinds.map((fee) => (
                <option key={fee.feeKindId} value={fee.feeKindId}>{fee.feeKindName} · Due {formatCurrency(Math.min(fee.balance, financeStatementQuery.data?.dues.outstandingDues ?? 0))}</option>
              ))}
            </Select>
          </PanelField>
          <PanelField label="Amount" field="paymentAmount" required>
            <Input id="panel-paymentAmount" type="number" step="0.01" min="0.01" max={selectedPaymentLimit} value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} disabled={!selectedPaymentFeeDue} />
            {selectedPaymentLimit ? <p className="mt-1 text-[11px] text-slate-500">Payable for this fee: {formatCurrency(selectedPaymentLimit)}</p> : null}
          </PanelField>
          <PanelField label="Paid on" field="paymentPaidOn" required>
            <DateInput id="panel-paymentPaidOn" value={paymentPaidOn} onChange={(v) => setPaymentPaidOn(v)} />
          </PanelField>
          <PanelField label="Payment mode" field="paymentMode" required>
            <Select id="panel-paymentMode" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
              <option value="dd">DD</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </Select>
          </PanelField>
          <PanelField label="Receipt number" field="paymentReceiptNumber">
            <Input id="panel-paymentReceiptNumber" value={paymentReceiptNumber} onChange={(e) => setPaymentReceiptNumber(e.target.value)} />
          </PanelField>
          <PanelField label="Remarks" field="paymentRemarks">
            <Textarea id="panel-paymentRemarks" value={paymentRemarks} onChange={(e) => setPaymentRemarks(e.target.value)} rows={2} />
          </PanelField>
        </div>
      </SidePanel>

      {/* Concession side panel */}
      <SidePanel
        open={panel === "concession"}
        title="Manage concession"
        subtitle={selectedEnrollment ? classTitle(selectedEnrollment.grade, selectedEnrollment.section) : ""}
        onClose={closePanel}
        footer={
          <>
            <Button onClick={() => concessionMutation.mutate()} disabled={concessionMutation.isPending}>
              {concessionMutation.isPending ? "Saving…" : "Save concession"}
            </Button>
            {selectedEnrollment?.concessionAmount && Number(selectedEnrollment.concessionAmount) > 0 ? (
              <Button variant="outline" onClick={() => deleteConcessionMutation.mutate()} disabled={deleteConcessionMutation.isPending}>
                {deleteConcessionMutation.isPending ? "Removing…" : "Remove concession"}
              </Button>
            ) : null}
            <Button variant="outline" onClick={closePanel}>Cancel</Button>
          </>
        }
      >
        {concessionError ? <div className="mb-4"><Alert tone="error">{concessionError}</Alert></div> : null}
        <div className="space-y-3">
          <PanelField label="Concession amount" field="concessionAmountInput" required>
            <Input id="panel-concessionAmountInput" type="number" step="0.01" min="0" value={concessionAmountInput} onChange={(e) => setConcessionAmountInput(e.target.value)} />
          </PanelField>
          <PanelField label="Frequency" field="concessionFrequencyInput" required>
            <Select id="panel-concessionFrequencyInput" value={concessionFrequencyInput} onChange={(e) => setConcessionFrequencyInput(e.target.value)}>
              <option value="monthly">Monthly</option>
              <option value="annually">Annually</option>
              <option value="one_time">One-time</option>
            </Select>
          </PanelField>
          <PanelField label="Reason" field="concessionReasonInput">
            <Textarea id="panel-concessionReasonInput" value={concessionReasonInput} onChange={(e) => setConcessionReasonInput(e.target.value)} rows={2} />
          </PanelField>
        </div>
      </SidePanel>
    </div>
  )
}

function Row({ label, value, mono }: { label: string; value: string | number; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className={cn("font-medium text-slate-900", mono && "tnum")}>{value}</dd>
    </div>
  )
}

function concessionFrequencyLabel(frequency: string | null | undefined): string {
  switch (frequency) {
    case "monthly":
      return "Monthly"
    case "annually":
      return "Annually"
    case "one_time":
      return "One-time"
    default:
      return frequency ?? "—"
  }
}

function AadhaarCell({
  value,
  revealed,
  onToggle,
}: {
  value?: string | null
  revealed: boolean
  onToggle: () => void
}) {
  if (!value) return <>—</>
  const displayValue = revealed ? value : maskIdentifier(value)
  return (
    <div className="flex items-center gap-1.5">
      <span className="tnum whitespace-nowrap">{displayValue}</span>
      <button
        type="button"
        onClick={onToggle}
        aria-label={revealed ? "Hide Aadhaar number" : "Show Aadhaar number"}
        className="text-slate-400 hover:text-slate-600"
        title={revealed ? "Hide" : "Show"}
      >
        {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
    </div>
  )
}

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-[12px] text-slate-500">{label}</p>
      <p className={cn("mt-1 text-[13px] font-medium text-slate-900", mono && "tnum")}>{value}</p>
    </div>
  )
}

function PanelField({
  label,
  field,
  required,
  children,
}: {
  label: string
  field: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div>
      <label htmlFor={`panel-${field}`} className="mb-1 block text-[12px] font-medium text-slate-600">
        {label}
        {required ? (
          <span aria-hidden className="ml-0.5 text-rose-500">
            *
          </span>
        ) : null}
      </label>
      {children}
    </div>
  )
}

function PanelErrors({
  errors,
  formError,
  onSelect,
}: {
  errors: FieldErrors
  formError: string | null
  onSelect: (field: string) => void
}) {
  const items = toErrorItems(errors)
  return (
    <>
      <ErrorSummary title="Not saved" errors={items} onSelect={onSelect} className="mb-4" />
      {formError ? (
        <div className="mb-4">
          <Alert tone="error">{formError}</Alert>
        </div>
      ) : null}
    </>
  )
}
