import { useMemo, useState, useEffect } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge, statusTone } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { SidePanel } from "@/components/ui/side-panel"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import {
  getDiscontinuation,
  getFinanceStatement,
  getStudent,
  getStudentEnrollments,
  listClasses,
  listYears,
  reactivateEnrollment,
} from "@/lib/api"
import { classTitle, formatCurrency, formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { AcademicYear, SchoolClass } from "@/lib/api"

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-[12px] text-slate-500">{label}</p>
      <p className={cn("mt-1 text-[13px] font-medium text-slate-900", mono && "tnum")}>{value}</p>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={statusTone(status)} dot>
      {status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()}
    </Badge>
  )
}

export function DiscontinuedStudentDetailPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  // App.tsx registers this route as /students/discontinued/:studentId. Reading "id"
  // returned undefined, so studentId became NaN, every student query stayed disabled
  // and the page fell straight through to "Student not found".
  const { studentId: studentIdParam } = useParams()
  const studentId = Number(studentIdParam)
  const requestedEnrollmentId = Number(searchParams.get("enrollmentId"))
  const [reactivatePanel, setReactivatePanel] = useState<boolean>(false)
  const [reactivateReason, setReactivateReason] = useState("")
  const [reactivateAcademicYearId, setReactivateAcademicYearId] = useState<number | null>(null)
  const [reactivateClassId, setReactivateClassId] = useState<number | null>(null)
  const [reactivateRollNumber, setReactivateRollNumber] = useState("")
  const [reactivateYears, setReactivateYears] = useState<AcademicYear[]>([])
  const [reactivateClasses, setReactivateClasses] = useState<SchoolClass[]>([])
  const [reactivateErrors, setReactivateErrors] = useState<{
    reason?: string
    academicYearId?: string
    classId?: string
    rollNumber?: string
  }>({})
  const [reactivateFormError, setReactivateFormError] = useState<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ["student", studentId],
    queryFn: () => getStudent(studentId),
    enabled: Number.isFinite(studentId),
  })

  const enrollmentsQuery = useQuery({
    queryKey: ["student-enrollments", studentId],
    queryFn: () => getStudentEnrollments(studentId),
    enabled: Number.isFinite(studentId),
  })

  // Links from the discontinued list always carry ?enrollmentId. When the link is
  // opened without it, fall back to the enrollment that actually exited.
  const enrollmentId = useMemo(() => {
    // Number(null) is 0 and would pass isFinite — require a real positive id.
    if (Number.isFinite(requestedEnrollmentId) && requestedEnrollmentId > 0) return requestedEnrollmentId
    const history = enrollmentsQuery.data ?? []
    const exited = history.find((item) => item.status.toLowerCase().includes("discontinued"))
    // Enrollments come back newest year first, so the head is the best guess.
    return exited?.id ?? history[0]?.id ?? Number.NaN
  }, [enrollmentsQuery.data, requestedEnrollmentId])

  const discontinuationQuery = useQuery({
    queryKey: ["discontinuation", enrollmentId],
    queryFn: () => getDiscontinuation(enrollmentId),
    enabled: Number.isFinite(enrollmentId),
  })

  const financeQuery = useQuery({
    queryKey: ["finance-statement", enrollmentId],
    queryFn: () => getFinanceStatement(enrollmentId),
    enabled: Number.isFinite(enrollmentId),
  })

  // Load academic years and default to the current year; load classes for the
  // selected year whenever it changes.
  useEffect(() => {
    void listYears().then((years) => {
      setReactivateYears(years)
      if (reactivateAcademicYearId === null) {
        const current = years.find((y) => y.isCurrent ?? y.current)
        if (current) setReactivateAcademicYearId(current.id)
      }
    })
  }, [])

  useEffect(() => {
    setReactivateClassId(null)
    setReactivateRollNumber("")
    if (!reactivateAcademicYearId) {
      setReactivateClasses([])
      return
    }
    void listClasses(reactivateAcademicYearId).then(setReactivateClasses)
  }, [reactivateAcademicYearId])

  const reactivateMutation = useMutation({
    mutationFn: () => {
      if (!enrollmentId) throw new Error("No enrollment selected")
      return reactivateEnrollment(enrollmentId, {
        reason: reactivateReason.trim(),
        classId: reactivateClassId ?? undefined,
        academicYearId: reactivateAcademicYearId ?? undefined,
        rollNumber: Number(reactivateRollNumber),
      })
    },
    onSuccess: () => {
            setReactivatePanel(false)
            setReactivateReason("")
            setReactivateAcademicYearId(null)
            setReactivateClassId(null)
            setReactivateRollNumber("")
            setReactivateErrors({})
            setReactivateFormError(null)
      void queryClient.invalidateQueries({ queryKey: ["discontinued"] })
      void queryClient.invalidateQueries({ queryKey: ["student", studentId] })
      navigate("/students/discontinued")
    },
    onError: (error) => {
      setReactivateFormError(error instanceof Error ? error.message : "Failed to reactivate student.")
    },
  })

  if (detailQuery.isLoading || enrollmentsQuery.isLoading || discontinuationQuery.isLoading || financeQuery.isLoading) {
    return <LoadingState label="Loading student record..." />
  }

  if (detailQuery.error instanceof Error) {
    return <Alert tone="error">{detailQuery.error.message}</Alert>
  }

  if (!detailQuery.data) {
    return <EmptyState title="Student not found">The record may have been removed.</EmptyState>
  }

  const { student, family } = detailQuery.data
  const enrollments = enrollmentsQuery.data ?? []
  const discontinuation = discontinuationQuery.data
  const finance = financeQuery.data
  const isPassOut = discontinuation?.reason.startsWith("Passed out student in academic ") ?? false
  // The class a student exited is the enrollment this record points at, not their category.
  const exitedEnrollment = enrollments.find((item) => item.id === enrollmentId) ?? enrollments[0]

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <PageHeader
            title={isPassOut ? "Passed Out Student" : "Discontinued Student"}
            description={`Admission ${student.admissionNumber}`}
            actions={
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => navigate(isPassOut ? "/students/pass-out" : "/students/discontinued")}
                  variant="outline"
                  size="sm"
                >
                  <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
                  {isPassOut ? "Back to pass out" : "Back to discontinued list"}
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    setReactivatePanel(true)
                    setReactivateReason("")
                    setReactivateAcademicYearId(null)
                    setReactivateClassId(null)
                    setReactivateRollNumber("")
                    setReactivateErrors({})
                    setReactivateFormError(null)
                  }}
                  disabled={reactivateMutation.isPending}
                >
                  {reactivateMutation.isPending ? "Reactivating..." : "Reactivate student"}
                </Button>
              </div>
            }
          />
        </div>
      </div>

      {reactivateFormError ? (
        <div className="mb-3">
          <Alert tone="error">{reactivateFormError}</Alert>
        </div>
      ) : null}

      {/* Basic Details */}
      <Card className="mt-4">
        <div className="p-4">
          <h2 className="text-lg font-semibold text-slate-900 mb-1">Basic Details</h2>
          <p className="text-[12px] text-slate-500 mb-4">
            {student.name} • {classTitle(exitedEnrollment?.grade, exitedEnrollment?.section)} •{" "}
            {formatDate(student.dateOfAdmission)}
          </p>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Info label="Admission number" value={student.admissionNumber} mono />
            <Info label="Full name" value={student.name} />
            <Info label="Gender" value={student.gender} />
            <Info label="Date of birth" value={formatDate(student.dateOfBirth)} />
            <Info label="Category" value={student.category ?? "—"} />
            <Info label="Religion" value={student.religion} />
            <Info label="Date of admission" value={formatDate(student.dateOfAdmission)} />
            <Info label="Email" value={student.email ?? "—"} />
            <Info label="PEN" value={student.penNumber} mono />
            <Info label="Aadhaar Shila" value={student.aadhaarShilaNumber ?? "—"} mono />
          </div>
          <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Remarks</h3>
          <p className="mt-2 text-[13px] text-slate-700">{student.remarks ?? "—"}</p>
        </div>
      </Card>

      {/* Family Details */}
      <Card className="mt-4">
        <div className="p-4">
          <h2 className="text-lg font-semibold text-slate-900 mb-1">Family Details</h2>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Info label="Father" value={family.fatherName} />
            <Info label="Mother" value={family.motherName} />
            <Info label="Contact" value={family.contactNumber} mono />
            <Info label="Alternate contact" value={family.alternateContactNumber ?? "—"} mono />
          </div>
          <div className="mt-5">
            <Info label="Address" value={family.address} />
          </div>
        </div>
      </Card>

      {/* Enrollment History */}
      <Card className="mt-4">
        <div className="p-4">
          <h2 className="text-lg font-semibold text-slate-900 mb-1">Enrollment History</h2>
          <Table>
            <THead>
              <Th>Class</Th>
              <Th className="w-40">Academic Year</Th>
              <Th className="w-40">Roll Number</Th>
              <Th className="w-40">Status</Th>
            </THead>
            <TBody>
              {enrollments.length === 0 ? (
                <tr>
                  <Td colSpan={4} className="text-center text-slate-500 py-4">
                    No enrollment records found.
                  </Td>
                </tr>
              ) : (
                enrollments.map((e) => (
                  <tr key={e.id} className={e.id === enrollmentId ? "bg-rose-50/50" : ""}>
                    <Td className="font-medium text-slate-900">
                      {classTitle(e.grade, e.section)}
                    </Td>
                    <Td className="tnum text-slate-600">{e.academicYear}</Td>
                    <Td className="tnum text-slate-600">{e.rollNumber ?? "—"}</Td>
                    <Td>
                      <StatusBadge status={e.status} />
                    </Td>
                  </tr>
                ))
              )}
            </TBody>
          </Table>
        </div>
      </Card>

      {/* Discontinuation Details */}
      {discontinuation ? (
        <Card className="mt-4">
          <div className="p-4">
            <h2 className="text-lg font-semibold text-slate-900 mb-1">{isPassOut ? "Pass-out Details" : "Discontinuation Details"}</h2>
            <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Info label={isPassOut ? "Passed out on" : "Discontinued on"} value={formatDate(discontinuation.discontinuationDate)} />
              <Info label="Dues status" value={finance ? (finance.dues.outstandingDues > 0 ? "PENDING" : "CLEARED") : discontinuation.duesStatus} />
              <Info label="Dues amount" value={finance ? formatCurrency(finance.dues.outstandingDues) : formatCurrency(Number(discontinuation.duesAmount))} />
              <Info label="Dues at exit" value={formatCurrency(Number(discontinuation.duesAmount))} />
            </div>
            <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500"> Discontinuation Reason</h3>
            <p className="mt-2 text-[13px] text-slate-700">{discontinuation.reason}</p>
            {discontinuation.remarks ? (
              <div className="mt-4">
                <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Remarks</h3>
                <p className="mt-2 text-[13px] text-slate-700">{discontinuation.remarks}</p>
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      {/* Fee Details */}
      {finance ? (
        <Card className="mt-4">
          <div className="p-4">
            <h2 className="text-lg font-semibold text-slate-900 mb-1">Fee Details</h2>
            <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Info label="Total charges" value={formatCurrency(finance.dues.totalCharges)} />
              <Info label="Total payments" value={formatCurrency(finance.dues.totalPayments)} />
              <Info label="Outstanding dues" value={formatCurrency(finance.dues.outstandingDues)} />
              <Info label="Concession" value={formatCurrency(finance.dues.concessionAmount)} />
              <Info label="Advance credit" value={formatCurrency(finance.dues.advanceCredit)} />
              <Info label="As of date" value={formatDate(finance.dues.asOfDate)} />
            </div>

            <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Charges</h3>
            <Table>
              <THead>
                <Th>Fee Type</Th>
                <Th className="w-40">Amount</Th>
                <Th className="w-40">Date</Th>
                <Th className="w-40">Remarks</Th>
              </THead>
              <TBody>
                {finance.charges.length === 0 ? (
                  <tr>
                    <Td colSpan={4} className="text-center text-slate-500 py-4">
                      No charges found.
                    </Td>
                  </tr>
                ) : (
                  finance.charges.map((c) => (
                    <tr key={c.id}>
                      <Td className="text-slate-900">{c.feeKindName}</Td>
                      <Td className="tnum text-slate-600">{formatCurrency(c.amount)}</Td>
                      <Td className="tnum text-slate-600">{formatDate(c.chargeDate)}</Td>
                      <Td className="text-slate-500">{c.remarks ?? "—"}</Td>
                    </tr>
                  ))
                )}
              </TBody>
            </Table>

            <h3 className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">Payments</h3>
            <Table>
              <THead>
                <Th>Fee Type</Th>
                <Th className="w-40">Amount</Th>
                <Th className="w-40">Date</Th>
                <Th className="w-40">Receipt</Th>
                <Th className="w-40">Mode</Th>
              </THead>
              <TBody>
                {finance.payments.length === 0 ? (
                  <tr>
                    <Td colSpan={5} className="text-center text-slate-500 py-4">
                      No payments found.
                    </Td>
                  </tr>
                ) : (
                  finance.payments.map((p) => (
                    <tr key={p.id}>
                      <Td className="text-slate-900">{p.feeKindName}</Td>
                      <Td className="tnum text-slate-600">{formatCurrency(p.amount)}</Td>
                      <Td className="tnum text-slate-600">{formatDate(p.paidOn)}</Td>
                      <Td className="text-slate-500">{p.receiptNumber ?? "—"}</Td>
                      <Td className="text-slate-500">{p.paymentMode}</Td>
                    </tr>
                  ))
                )}
              </TBody>
            </Table>
          </div>
        </Card>
      ) : null}

      {/* Reactivate SidePanel */}
      <SidePanel
        open={reactivatePanel}
        title="Reactivate student"
        subtitle={`Restore ${student.name} to active enrollment status.`}
        onClose={() => {
          setReactivatePanel(false)
          setReactivateReason("")
          setReactivateErrors({})
          setReactivateFormError(null)
        }}
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setReactivatePanel(false)
                setReactivateReason("")
                setReactivateErrors({})
                setReactivateFormError(null)
              }}
              disabled={reactivateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => {
                if (!reactivateReason.trim()) {
                  setReactivateErrors({ reason: "Reason is required" })
                  setReactivateFormError(null)
                  return
                }
                setReactivateErrors({})
                setReactivateFormError(null)
                reactivateMutation.mutate()
              }}
              disabled={reactivateMutation.isPending}
            >
              {reactivateMutation.isPending ? "Reactivating..." : "Reactivate"}
            </Button>
          </div>
        }
      >
        {isPassOut ? (
          <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 p-3">
            <p className="text-[12px] text-rose-800">
              <strong>Warning:</strong> This student is a pass-out. Reactivating is not advised; it will restore them as an active student in the current session. Proceed only if this is intentional.
            </p>
          </div>
        ) : null}
        {reactivateFormError ? (
          <div className="mb-3">
            <Alert tone="error">{reactivateFormError}</Alert>
          </div>
        ) : null}

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              const nextErrors: {
                reason?: string
                academicYearId?: string
                classId?: string
                rollNumber?: string
              } = {}
              if (!reactivateReason.trim()) {
                nextErrors.reason = "Reason is required"
              }
              if (!reactivateAcademicYearId) {
                nextErrors.academicYearId = "Academic year is required"
              }
              if (!reactivateClassId) {
                nextErrors.classId = "Class is required"
              }
              const roll = Number(reactivateRollNumber)
              if (!reactivateRollNumber.trim() || !Number.isFinite(roll) || roll <= 0) {
                nextErrors.rollNumber = "Enter a valid roll number"
              }
              if (Object.keys(nextErrors).length > 0) {
                setReactivateErrors(nextErrors)
                setReactivateFormError(null)
                return
              }
              setReactivateErrors({})
              setReactivateFormError(null)
              reactivateMutation.mutate()
            }}
          >
          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Reason for reactivation
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <textarea
              id="reactivate-reason"
              value={reactivateReason}
              onChange={(event) => setReactivateReason(event.target.value)}
              className={cn(
                "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-500",
                "focus-visible:ring-2 focus-visible:ring-teal-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                reactivateErrors.reason ? "border-rose-500" : "border-slate-300",
              )}
              required
              rows={3}
              placeholder="e.g. Student rejoining after gap year, data entry correction, etc."
            />
            {reactivateErrors.reason ? (
              <p className="mt-1 text-[12px] text-rose-600">{reactivateErrors.reason}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Academic year
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <select
              id="reactivate-academic-year"
              value={reactivateAcademicYearId ?? ""}
              onChange={(event) => {
                const v = event.target.value
                setReactivateAcademicYearId(v ? Number(v) : null)
              }}
              required
              className={cn(
                "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm",
                "focus-visible:ring-2 focus-visible:ring-teal-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                reactivateErrors.academicYearId ? "border-rose-500" : "border-slate-300",
              )}
            >
              <option value="">Select academic year</option>
              {reactivateYears.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                  {(year.isCurrent ?? year.current) ? " (current)" : ""}
                </option>
              ))}
            </select>
            {reactivateErrors.academicYearId ? (
              <p className="mt-1 text-[12px] text-rose-600">{reactivateErrors.academicYearId}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Class
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <select
              id="reactivate-class"
              value={reactivateClassId ?? ""}
              onChange={(event) => {
                const v = event.target.value
                setReactivateClassId(v ? Number(v) : null)
              }}
              required
              disabled={!reactivateAcademicYearId}
              className={cn(
                "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm",
                "focus-visible:ring-2 focus-visible:ring-teal-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                reactivateErrors.classId ? "border-rose-500" : "border-slate-300",
              )}
            >
              <option value="">Select class</option>
              {reactivateClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {classTitle(c.grade, c.section)}
                </option>
              ))}
            </select>
            {reactivateErrors.classId ? (
              <p className="mt-1 text-[12px] text-rose-600">{reactivateErrors.classId}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Roll number
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <input
              id="reactivate-roll-number"
              type="number"
              value={reactivateRollNumber}
              onChange={(event) => setReactivateRollNumber(event.target.value)}
              required
              min="1"
              className={cn(
                "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm",
                "focus-visible:ring-2 focus-visible:ring-teal-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                reactivateErrors.rollNumber ? "border-rose-500" : "border-slate-300",
              )}
            />
            {reactivateErrors.rollNumber ? (
              <p className="mt-1 text-[12px] text-rose-600">{reactivateErrors.rollNumber}</p>
            ) : null}
          </div>

          <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 mt-2">
            <p className="text-[12px] text-teal-800">
              <strong>Note:</strong> Reactivating will restore the enrollment to ACTIVE status.
              The student will once again appear in class rosters and student lists.
            </p>
          </div>
        </form>
      </SidePanel>
    </div>
  )
}
