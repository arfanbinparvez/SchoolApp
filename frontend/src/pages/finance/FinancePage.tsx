import { Fragment, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronDown, ChevronRight, Search } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, StatCard } from "@/components/ui/card"
import { DateInput, Field, Input, Select } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import {
  createPayment,
  getFinanceStatement,
  getStudentEnrollments,
  listYears,
  searchStudents,
  syncEnrollmentFees,
  type FinanceStatement,
  type StudentListItem,
} from "@/lib/api"
import { asBool, formatCurrency, formatDate, formatDateTime, todayIso } from "@/lib/format"

type StudentSearch = {
  name?: string
  admissionNumber?: string
  fatherName?: string
  includeDiscontinued?: boolean
}

export function FinancePage({ statementOnly = false }: { statementOnly?: boolean }) {
  const queryClient = useQueryClient()
  const [studentName, setStudentName] = useState("")
  const [admissionNumber, setAdmissionNumber] = useState("")
  const [fatherName, setFatherName] = useState("")
  const [submittedSearch, setSubmittedSearch] = useState<StudentSearch | null>(null)
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null)
  const [selectedStudent, setSelectedStudent] = useState<StudentListItem | null>(null)
  const [enrollmentId, setEnrollmentId] = useState("")
  const [feeKindId, setFeeKindId] = useState("")
  const [amount, setAmount] = useState("")
  const [paidOn, setPaidOn] = useState(() => todayIso())
  const [paymentMode, setPaymentMode] = useState("cash")
  const [receiptNumber, setReceiptNumber] = useState("")
  const [remarks, setRemarks] = useState("")
  const [concessionAmount, setConcessionAmount] = useState("")
  const [concessionReason, setConcessionReason] = useState("")
  const [expandedFeeKindKey, setExpandedFeeKindKey] = useState<string | null>(null)
  const [expandedEnrollmentIds, setExpandedEnrollmentIds] = useState<Set<number> | null>(null)

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const studentsQuery = useQuery({
    queryKey: ["finance-students", submittedSearch],
    queryFn: () => searchStudents({ ...submittedSearch, limit: 50 }),
    enabled: submittedSearch !== null,
  })
  const enrollmentsQuery = useQuery({
    queryKey: ["student-enrollments", selectedStudentId],
    queryFn: () => getStudentEnrollments(selectedStudentId ?? 0),
    enabled: selectedStudentId !== null,
  })
  const enrollments = enrollmentsQuery.data ?? []
  const enrollmentStatementQueries = useQueries({
    queries: enrollments.map((enrollment) => ({
      queryKey: ["statement", enrollment.id],
      queryFn: async () => {
        await syncEnrollmentFees(enrollment.id)
        return getFinanceStatement(enrollment.id)
      },
      enabled: selectedStudentId !== null,
    })),
  })

  const paymentMutation = useMutation({
    mutationFn: () =>
      createPayment({
        enrollmentId: Number(enrollmentId),
        feeKindId: Number(feeKindId),
        amount: Number(amount),
        paidOn,
        paymentMode,
        receiptNumber: receiptNumber || undefined,
        remarks: remarks || undefined,
        concessionAmount: concessionAmount ? Number(concessionAmount) : undefined,
        concessionReason: concessionReason || undefined,
      }),
    onSuccess: () => {
      setFeeKindId("")
      setAmount("")
      setReceiptNumber("")
      setRemarks("")
      setConcessionAmount("")
      setConcessionReason("")
      void queryClient.invalidateQueries({ queryKey: ["statement", Number(enrollmentId)] })
      void queryClient.invalidateQueries({ queryKey: ["finance-dashboard"] })
    },
  })

  const statementEntries = enrollments.map((enrollment, index) => ({
    enrollment,
    query: enrollmentStatementQueries[index],
  }))
  const selectedStatementEntry = statementEntries.find((entry) => entry.enrollment.id === Number(enrollmentId))
  const statement = selectedStatementEntry?.query.data
  const loadedStatements = statementEntries
    .map((entry) => entry.query.data)
    .filter((item): item is FinanceStatement => Boolean(item))
  const pendingStatementCount = statementEntries.filter((entry) => entry.query.isLoading).length
  const aggregateDues = loadedStatements.reduce(
    (totals, item) => ({
      totalCharges: totals.totalCharges + item.dues.totalCharges,
      totalPayments: totals.totalPayments + item.dues.totalPayments,
      concessionAmount: totals.concessionAmount + item.dues.concessionAmount,
      outstandingDues: totals.outstandingDues + item.dues.outstandingDues,
    }),
    { totalCharges: 0, totalPayments: 0, concessionAmount: 0, outstandingDues: 0 },
  )

  const currentYear = (yearsQuery.data ?? []).find((year) => asBool(year.isCurrent, year.current))
  const defaultEnrollment = enrollments.find(
    (enrollment) => currentYear?.id === enrollment.academicYearId && enrollment.status.toLowerCase().includes("active"),
  ) ?? enrollments.find((enrollment) => enrollment.status.toLowerCase().includes("active")) ?? enrollments[0]
  const defaultEnrollmentId = defaultEnrollment?.id ?? null
  const defaultExpandedEnrollmentIds = useMemo(
    () => new Set(defaultEnrollmentId === null ? [] : [defaultEnrollmentId]),
    [defaultEnrollmentId],
  )
  const expandedIds = expandedEnrollmentIds ?? defaultExpandedEnrollmentIds

  useEffect(() => {
    if (!enrollmentId && defaultEnrollmentId !== null) {
      setEnrollmentId(String(defaultEnrollmentId))
    }
  }, [defaultEnrollmentId, enrollmentId])

  const setEnrollmentExpanded = (id: number, expanded: boolean) => {
    setExpandedEnrollmentIds((current) => {
      const next = new Set(current ?? defaultExpandedEnrollmentIds)
      if (expanded) {
        next.add(id)
      } else {
        next.delete(id)
      }
      return next
    })
  }
  const collapseAllEnrollments = () => setExpandedEnrollmentIds(new Set())
  const expandAllEnrollments = () => setExpandedEnrollmentIds(new Set(enrollments.map((enrollment) => enrollment.id)))

  const payableFeeKinds = statement?.dues.outstandingDues && statement.dues.outstandingDues > 0
    ? statement.dues.feeKinds.filter((fee) => fee.balance > 0)
    : []
  const selectedFeeDue = payableFeeKinds.find((fee) => fee.feeKindId === Number(feeKindId))
  const selectedFeePaymentLimit = selectedFeeDue && statement
    ? Math.min(selectedFeeDue.balance, statement.dues.outstandingDues)
    : undefined

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title={statementOnly ? "Fee statement" : "Fee collection"}
        description={statementOnly ? "Search for a student to review charges, payments, and dues across all enrollments." : "Find a student, review the combined amount due, and record a fee payment."}
      />
      {!statementOnly ? (
        <Card className="mb-5">
          <div className="flex flex-wrap gap-2">
            <Link to="/finance/fee-kinds"><Button variant="outline" size="sm">Manage fee types</Button></Link>
            <Link to="/finance/fee-structures"><Button variant="outline" size="sm">Manage fee structures</Button></Link>
            <Link to="/finance/concessions"><Button variant="outline" size="sm">Manage concessions</Button></Link>
          </div>
        </Card>
      ) : null}

      <Card className="mb-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Find a student</h2>
          <p className="mt-1 text-sm text-slate-500">Search by name, father name, or admission number, or narrow the results by class.</p>
        </div>
        {selectedStudent ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4">
            <div>
              <p className="font-semibold text-teal-950">{selectedStudent.name}</p>
              <p className="mt-0.5 text-sm text-teal-800">Admission no. {selectedStudent.admissionNumber} · {selectedStudent.className ?? "Class unavailable"}</p>
            </div>
            <Button type="button" variant="outline" onClick={() => {
              setSelectedStudent(null)
              setSelectedStudentId(null)
              setEnrollmentId("")
              setFeeKindId("")
              setAmount("")
              setExpandedFeeKindKey(null)
              setExpandedEnrollmentIds(null)
            }}>Change student</Button>
          </div>
        ) : (
          <>
            <form
              className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-end"
              onSubmit={(event) => {
                event.preventDefault()
                const name = studentName.trim()
                const father = fatherName.trim()
                const admission = admissionNumber.trim()
                if (!name && !father && !admission) return
                setEnrollmentId("")
                setFeeKindId("")
                setAmount("")
                setExpandedFeeKindKey(null)
                setExpandedEnrollmentIds(null)
                setSubmittedSearch({
                  name: name || undefined,
                  fatherName: father || undefined,
                  admissionNumber: admission || undefined,
                  includeDiscontinued: true,
                })
              }}
            >
              <Field label="Student name" htmlFor="fee-collection-student-name">
                <Input id="fee-collection-student-name" value={studentName} onChange={(event) => setStudentName(event.target.value)} placeholder="Enter student name" />
              </Field>
              <Field label="Admission number" htmlFor="fee-collection-admission-number">
                <Input id="fee-collection-admission-number" value={admissionNumber} onChange={(event) => setAdmissionNumber(event.target.value)} placeholder="Enter admission number" />
              </Field>
              <Field label="Father name" htmlFor="fee-collection-father-name">
                <Input id="fee-collection-father-name" value={fatherName} onChange={(event) => setFatherName(event.target.value)} placeholder="Enter father name" />
              </Field>
              <Button type="submit" disabled={!studentName.trim() && !fatherName.trim() && !admissionNumber.trim()}>
                <Search aria-hidden className="h-4 w-4" />
                Search students
              </Button>
            </form>
            {yearsQuery.error instanceof Error ? <div className="mt-3"><Alert tone="warning">Could not load the current academic year: {yearsQuery.error.message}</Alert></div> : null}
            {studentsQuery.error instanceof Error ? <div className="mt-3"><Alert tone="error">{studentsQuery.error.message}</Alert></div> : null}
            {(studentsQuery.data ?? []).length > 0 ? (
              <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                {(studentsQuery.data ?? []).map((student) => (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(student.id)
                      setSelectedStudent(student)
                      setEnrollmentId("")
                      setFeeKindId("")
                      setAmount("")
                      setExpandedFeeKindKey(null)
                      setExpandedEnrollmentIds(null)
                    }}
                    className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-50"
                  >
                    <span className="font-medium text-slate-900">{student.name}</span>
                    <span className="text-sm text-slate-600">{student.fatherName ? `Father: ${student.fatherName} · ` : ""}Admission no. {student.admissionNumber} · {student.className ?? "Class unavailable"}</span>
                  </button>
                ))}
              </div>
            ) : null}
            {submittedSearch && !studentsQuery.isLoading && !studentsQuery.error && (studentsQuery.data ?? []).length === 0 ? (
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">No students matched these search details.</p>
            ) : null}
            {studentsQuery.isLoading ? <div className="mt-4"><LoadingState label="Searching students..." /></div> : null}
          </>
        )}
        {selectedStudent ? (
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium text-slate-700">
              {statementOnly
                ? "Fee details for every enrollment are listed below."
                : "The current enrollment is selected automatically. Choose another enrollment only when payment should be recorded there."}
            </p>
            {enrollmentsQuery.isLoading ? <LoadingState label="Loading enrollments..." /> : null}
            {enrollmentsQuery.error instanceof Error ? <Alert tone="error">{enrollmentsQuery.error.message}</Alert> : null}
            {!enrollmentsQuery.isLoading && !enrollmentsQuery.error && enrollments.length === 0 ? <p className="text-sm text-slate-500">No enrollments were found for this student.</p> : null}
            {!statementOnly && enrollments.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {enrollments.map((enrollment) => {
                  const selected = Number(enrollmentId) === enrollment.id
                  return (
                    <button
                      key={enrollment.id}
                      type="button"
                      onClick={() => {
                        setEnrollmentId(String(enrollment.id))
                        setFeeKindId("")
                        setAmount("")
                        setExpandedFeeKindKey(null)
                      }}
                      className={`rounded-xl border px-3 py-2 text-left transition ${selected ? "border-teal-400 bg-teal-50 text-teal-950" : "border-slate-200 hover:border-teal-300 hover:bg-teal-50/60"}`}
                    >
                      <span className="block text-sm font-medium">{enrollment.grade}{enrollment.section ? ` - ${enrollment.section}` : ""}</span>
                      <span className="mt-0.5 block text-xs text-slate-600">{enrollment.academicYear} · {enrollment.status}</span>
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>
        ) : null}
      </Card>

      {!selectedStudent ? (
        <EmptyState title="Search for a student">
          Enter a student name, father name, or admission number, then search.
        </EmptyState>
      ) : enrollmentsQuery.isLoading ? (
        <LoadingState label="Loading enrollments..." />
      ) : enrollmentsQuery.error instanceof Error ? (
        <Alert tone="error">{enrollmentsQuery.error.message}</Alert>
      ) : enrollments.length === 0 ? (
        <EmptyState title="No enrollments found">
          This student has no enrollments to review.
        </EmptyState>
      ) : (
        <div className="space-y-5">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Student fee statement</p>
                <h2 className="mt-1 text-xl font-semibold text-slate-900">{selectedStudent.name}</h2>
                <p className="mt-1 text-sm text-slate-600">Admission no. {selectedStudent.admissionNumber} · {enrollments.length} {enrollments.length === 1 ? "enrollment" : "enrollments"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={collapseAllEnrollments}>Collapse all</Button>
                <Button type="button" variant="outline" size="sm" onClick={expandAllEnrollments}>Expand all</Button>
              </div>
            </div>
            {pendingStatementCount > 0 ? (
              <div className="mt-4"><Alert tone="warning">Loading fee details for {pendingStatementCount} {pendingStatementCount === 1 ? "enrollment" : "enrollments"}.</Alert></div>
            ) : null}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Total charges" value={formatCurrency(aggregateDues.totalCharges)} />
              <StatCard label="Total payments" value={formatCurrency(aggregateDues.totalPayments)} />
              <StatCard label="Concession" value={formatCurrency(aggregateDues.concessionAmount)} />
              <StatCard label="Outstanding due" value={formatCurrency(aggregateDues.outstandingDues)} />
            </div>
            <p className="mt-3 text-xs text-slate-500">Totals include every enrollment listed below, including dues from previous academic years.</p>
          </Card>

          {statementEntries.map((entry) => {
            const enrollment = entry.enrollment
            const enrollmentStatement = entry.query.data
            const dues = enrollmentStatement?.dues
            const expanded = expandedIds.has(enrollment.id)
            const isPaymentEnrollment = Number(enrollmentId) === enrollment.id
            return (
              <Card key={enrollment.id} className="overflow-hidden p-0">
                <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setEnrollmentExpanded(enrollment.id, !expanded)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    {expanded ? <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-slate-500" /> : <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-slate-500" />}
                    <span className="min-w-0">
                      <span className="block font-semibold text-slate-900">{enrollment.grade}{enrollment.section ? ` - ${enrollment.section}` : ""}</span>
                      <span className="mt-0.5 block text-sm text-slate-600">{enrollment.academicYear} · {enrollment.status}</span>
                    </span>
                  </button>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                    <EnrollmentTotal label="Charges" value={dues?.totalCharges} loading={entry.query.isLoading} />
                    <EnrollmentTotal label="Payments" value={dues?.totalPayments} loading={entry.query.isLoading} />
                    <EnrollmentTotal label="Concession" value={dues?.concessionAmount} loading={entry.query.isLoading} />
                    <EnrollmentTotal label="Outstanding" value={dues?.outstandingDues} loading={entry.query.isLoading} />
                  </div>
                </div>
                {expanded ? (
                  <div className="border-t border-slate-200 p-5">
                    {entry.query.isLoading ? (
                      <LoadingState label="Loading enrollment fees..." />
                    ) : entry.query.error instanceof Error ? (
                      <Alert tone="error">{entry.query.error.message}</Alert>
                    ) : enrollmentStatement ? (
                      <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Enrollment statement</p>
                            <p className="mt-1 text-sm text-slate-600">{enrollmentStatement.enrollment.studentName} · Admission no. {enrollmentStatement.enrollment.admissionNumber}</p>
                          </div>
                          {!statementOnly ? (
                            <Button
                              type="button"
                              size="sm"
                              variant={isPaymentEnrollment ? "secondary" : "outline"}
                              onClick={() => {
                                setEnrollmentId(String(enrollment.id))
                                setFeeKindId("")
                                setAmount("")
                                setExpandedFeeKindKey(null)
                              }}
                            >
                              {isPaymentEnrollment ? "Payment enrollment" : "Use for payment"}
                            </Button>
                          ) : null}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                          <StatCard label="Charges" value={formatCurrency(enrollmentStatement.dues.totalCharges)} />
                          <StatCard label="Payments" value={formatCurrency(enrollmentStatement.dues.totalPayments)} />
                          <StatCard label="Concession" value={formatCurrency(enrollmentStatement.dues.concessionAmount)} />
                          <StatCard label="Outstanding due" value={formatCurrency(enrollmentStatement.dues.outstandingDues)} />
                        </div>
                        <FeeKindDuesTable
                          statement={enrollmentStatement}
                          expandedKey={expandedFeeKindKey}
                          onExpandedKeyChange={setExpandedFeeKindKey}
                        />
                        {statementOnly ? <StatementActivity statement={enrollmentStatement} /> : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </Card>
            )
          })}

          {!statementOnly && statement ? (
            <Card>
              <h3 className="mb-1 text-lg font-semibold">Record payment</h3>
              <p className="mb-3 text-sm text-slate-600">
                Recording for {statement.enrollment.academicYearName} · {statement.enrollment.grade}{statement.enrollment.section ? ` - ${statement.enrollment.section}` : ""}. The totals above include all enrollments.
              </p>
              <form className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5" onSubmit={(event) => { event.preventDefault(); paymentMutation.mutate() }}>
                <Field label="Fee type">
                  <Select value={feeKindId} onChange={(event) => setFeeKindId(event.target.value)} required>
                    <option value="">Select fee</option>
                    {payableFeeKinds.map((fee) => <option key={fee.feeKindId} value={fee.feeKindId}>{fee.feeKindName} · Due {formatCurrency(Math.min(fee.balance, statement.dues.outstandingDues))}</option>)}
                  </Select>
                  {payableFeeKinds.length === 0 ? <p className="mt-1 text-xs text-slate-500">No fee-kind dues are available to pay for this enrollment.</p> : null}
                </Field>
                <Field label="Amount">
                  <Input type="number" min="0.01" max={selectedFeePaymentLimit} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required disabled={!selectedFeeDue} />
                  {selectedFeePaymentLimit ? <p className="mt-1 text-xs text-slate-500">Payable for this fee: {formatCurrency(selectedFeePaymentLimit)}</p> : null}
                </Field>
                <Field label="Paid on"><DateInput value={paidOn} onChange={setPaidOn} required /></Field>
                <Field label="Mode">
                  <Select value={paymentMode} onChange={(event) => setPaymentMode(event.target.value)}>
                    <option value="cash">Cash</option><option value="upi">UPI</option><option value="cheque">Cheque</option><option value="bank">Bank</option>
                  </Select>
                </Field>
                <Field label="Receipt number"><Input value={receiptNumber} onChange={(event) => setReceiptNumber(event.target.value)} /></Field>
                <Field label="Remarks"><Input value={remarks} onChange={(event) => setRemarks(event.target.value)} /></Field>
                <Field label="Concession amount"><Input type="number" min="0" step="0.01" value={concessionAmount} onChange={(event) => setConcessionAmount(event.target.value)} /></Field>
                <Field label="Concession reason"><Input value={concessionReason} onChange={(event) => setConcessionReason(event.target.value)} /></Field>
                <div className="xl:col-span-5">
                  {paymentMutation.error instanceof Error ? <Alert tone="error">{paymentMutation.error.message}</Alert> : null}
                  {paymentMutation.isSuccess ? <Alert tone="success">Payment recorded.</Alert> : null}
                  <Button type="submit" className="mt-3" disabled={paymentMutation.isPending || !selectedFeePaymentLimit || !amount || Number(amount) > selectedFeePaymentLimit}>{paymentMutation.isPending ? "Saving..." : "Save payment"}</Button>
                </div>
              </form>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  )
}

function EnrollmentTotal({ label, value, loading = false }: { label: string; value?: number; loading?: boolean }) {
  return (
    <div className="text-right">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="tnum mt-0.5 text-sm font-semibold text-slate-900">{loading ? "…" : value === undefined ? "—" : formatCurrency(value)}</p>
    </div>
  )
}

function FeeKindDuesTable({
  statement,
  expandedKey,
  onExpandedKeyChange,
}: {
  statement: FinanceStatement
  expandedKey: string | null
  onExpandedKeyChange: (key: string | null) => void
}) {
  return (
    <div>
      <h3 className="mb-3 text-lg font-semibold">Fee totals by kind</h3>
      {statement.dues.feeKinds.length ? (
        <Table>
          <THead><Th>Fee</Th><Th className="text-right">Charged</Th><Th className="text-right">Paid</Th><Th className="text-right">Concession</Th><Th className="text-right">Remaining due</Th></THead>
          <TBody>
            {statement.dues.feeKinds.map((fee) => {
              const monthTotals = new Map<string, { total: number; count: number }>()
              statement.charges.filter((charge) => charge.feeKindId === fee.feeKindId).forEach((charge) => {
                const month = charge.chargeDate.slice(0, 7)
                const current = monthTotals.get(month) ?? { total: 0, count: 0 }
                monthTotals.set(month, { total: current.total + charge.amount, count: current.count + 1 })
              })
              const months = Array.from(monthTotals.entries()).sort(([left], [right]) => left.localeCompare(right))
              const key = `${statement.enrollment.id}:${fee.feeKindId}`
              const expanded = expandedKey === key
              return (
                <Fragment key={fee.feeKindId}>
                  <tr>
                    <Td>
                      <button type="button" className="inline-flex items-center gap-1 text-left font-medium text-slate-800 hover:text-teal-700" aria-expanded={expanded} onClick={() => onExpandedKeyChange(expanded ? null : key)}>
                        {expanded ? <ChevronDown aria-hidden className="h-4 w-4" /> : <ChevronRight aria-hidden className="h-4 w-4" />}
                        {fee.feeKindName}
                      </button>
                    </Td>
                    <Td className="tnum text-right">{formatCurrency(fee.totalCharges)}</Td>
                    <Td className="tnum text-right">{formatCurrency(fee.totalPayments)}</Td>
                    <Td className="tnum text-right">{formatCurrency(fee.concessionAmount)}</Td>
                    <Td className="tnum text-right font-medium">{formatCurrency(Math.max(0, fee.balance))}</Td>
                  </tr>
                  {expanded ? (
                    <tr className="bg-slate-50/70">
                      <Td colSpan={5}>
                        {months.length ? (
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Monthly charges</p>
                            {months.map(([month, summary]) => (
                              <div key={month} className="flex items-center justify-between gap-4 text-sm">
                                <span className="text-slate-700">{new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`))}<span className="ml-2 text-xs text-slate-500">{summary.count} {summary.count === 1 ? "charge" : "charges"}</span></span>
                                <span className="tnum font-medium text-slate-800">{formatCurrency(summary.total)}</span>
                              </div>
                            ))}
                            <p className="pt-1 text-xs text-slate-500">Payments are summarized by fee type; they are not allocated to individual months.</p>
                          </div>
                        ) : <p className="text-sm text-slate-500">No charges have been applied for this fee type.</p>}
                      </Td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
          </TBody>
        </Table>
      ) : <p className="text-sm text-slate-500">No fees are due for this enrollment.</p>}
    </div>
  )
}

function StatementActivity({ statement }: { statement: FinanceStatement }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <h3 className="mb-3 text-lg font-semibold">Charges</h3>
        <Table>
          <THead><Th>Fee</Th><Th>Date</Th><Th className="text-right">Amount</Th></THead>
          <TBody>
            {statement.charges.map((charge) => <tr key={charge.id}><Td>{charge.feeKindName}</Td><Td>{formatDate(charge.chargeDate)}</Td><Td className="tnum text-right">{formatCurrency(charge.amount)}</Td></tr>)}
          </TBody>
        </Table>
      </Card>
      <Card>
        <h3 className="mb-3 text-lg font-semibold">Payments</h3>
        <Table>
          <THead>
            <Th>Fee</Th>
            <Th>Date</Th>
            <Th className="text-right">Amount</Th>
            <Th className="text-right">Concession</Th>
            <Th className="text-left">Reason</Th>
            <Th className="text-right">Total</Th>
          </THead>
          <TBody>
            {statement.payments.map((payment) => (
              <tr key={payment.id}>
                <Td>{payment.feeKindName}</Td>
                <Td>{formatDateTime(payment.createdAt)}</Td>
                <Td className="tnum text-right">{formatCurrency(payment.amount)}</Td>
                <Td className="tnum text-right">
                  {payment.concessionAmount ? formatCurrency(payment.concessionAmount) : "—"}
                </Td>
                <Td className="tnum text-right">
                  {payment.concessionAmount ? payment.concessionReason || "—" : "—"}
                </Td>
                <Td className="tnum text-right">
                  {formatCurrency(
                    payment.amount + (payment.concessionAmount ?? 0)
                  )}
                </Td>
              </tr>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  )
}
