import { useState, Fragment } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, ChevronDown, ChevronRight } from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { Select } from "@/components/ui/input"
import {
  getFinanceDashboardBreakdown,
  getFinanceStatement,
  listYears,
  type AcademicYear,
  type FinanceDashboardBreakdown,
  type FinanceStatement,
} from "@/lib/api"
import { asBool, formatCurrency, formatDate, formatDateTime, formatMoney } from "@/lib/format"

const METRIC_LABELS: Record<string, string> = {
  charges: "Total charges",
  payments: "Collected",
  concessions: "Concessions",
  outstanding: "Outstanding",
  previous_balance: "Previous balance",
}

type ClassGroup = {
  classKey: string
  grade: string
  section: string | null
  academicYearName: string
  total: number
  students: FinanceDashboardBreakdown["items"][number][]
}

type StudentRowProps = {
  item: FinanceDashboardBreakdown["items"][number]
  isExpanded: boolean
  onToggle: () => void
  statement: FinanceStatement | undefined
}

function StudentRow({ item, isExpanded, onToggle, statement }: StudentRowProps) {
  const showStatement =
    isExpanded && statement !== undefined && statement.enrollment.id === item.enrollmentId

  return (
    <Fragment key={item.enrollmentId}>
      <tr>
        <td className="w-[240px]">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isExpanded}
            className="inline-flex items-center gap-1 w-full text-left text-sm font-medium text-slate-800 hover:text-teal-700"
          >
            {isExpanded ? (
              <ChevronDown aria-hidden className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ChevronRight aria-hidden className="h-3.5 w-3.5 shrink-0" />
            )}
            {item.studentName}
          </button>
        </td>
        <td className="text-slate-600 text-sm w-[160px]">{item.admissionNumber}</td>
        <td className="text-sm w-[120px]">{item.status}</td>
        <td className="tnum text-right text-sm font-medium w-[160px]">
          {formatMoney(item.amount)}
        </td>
      </tr>
      {showStatement && (
        <tr className="bg-slate-50/50">
          <td colSpan={3}>
            <div className="mt-3 grid gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="mb-3 text-lg font-semibold">Charges</h3>
                <table className="w-full min-w-full text-left text-[13px] border-collapse">
                  <thead>
                    <tr>
                      <th>Fee</th>
                      <th>Date</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.charges.length ? (
                      statement.charges.map((charge) => (
                        <tr key={charge.id}>
                          <td>{charge.feeKindName}</td>
                          <td>{formatDate(charge.chargeDate)}</td>
                          <td className="tnum text-right">
                            {formatCurrency(charge.amount)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="text-sm text-slate-500">
                          No charges.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </Card>
              <Card>
                <h3 className="mb-3 text-lg font-semibold">Payments</h3>
                <table className="w-full min-w-full text-left text-[13px] border-collapse">
                      <thead>
                    <tr>
                      <th>Fee</th>
                      <th>Date</th>
                      <th className="text-right pr-4">Amount</th>
                      <th className="text-right pr-4">Concession</th>
                      <th className="text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.payments.length ? (
                      statement.payments.map((payment) => (
                        <tr key={payment.id}>
                          <td>{payment.feeKindName}</td>
                          <td>{formatDateTime(payment.createdAt)}</td>
                          <td className="tnum text-right pr-4">
                            {formatCurrency(payment.amount)}
                          </td>
                          <td className="tnum text-right pr-4">
                            {payment.concessionAmount
                              ? formatCurrency(payment.concessionAmount)
                              : "—"}
                          </td>
                          <td className="tnum text-right">
                            {formatCurrency(payment.amount + (payment.concessionAmount ?? 0))}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="text-sm text-slate-500">
                          No payments.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </Card>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Outstanding due for this student:{" "}
              {formatCurrency(statement.dues.outstandingDues)}
            </p>
            {statement.previousBalance && statement.previousBalance.remaining > 0 ? (
              <p className="mt-1 text-xs text-amber-700">
                Carried previous balance remaining:{" "}
                {formatCurrency(statement.previousBalance.remaining)}
              </p>
            ) : null}
          </td>
        </tr>
      )}
    </Fragment>
  )
}

export function FinanceDashboardBreakdownPage() {
  const [searchParams] = useSearchParams()
  const metric = (searchParams.get("metric") ?? "charges") as
    | "charges"
    | "payments"
    | "concessions"
    | "outstanding"
    | "previous_balance"
  const label = searchParams.get("label") ?? METRIC_LABELS[metric]

  const yearsQuery = useQuery({ queryKey: ["finance-breakdown-years"], queryFn: listYears })
  const years = (yearsQuery.data as AcademicYear[] ?? []).sort(
    (a, b) => a.name.localeCompare(b.name),
  )

  const currentYearId = years.find((y) => asBool(y.isCurrent, y.current))?.id
  const initialYearId = searchParams.get("academicYearId") ?? String(currentYearId ?? years[0]?.id ?? "")
  const [academicYearId, setAcademicYearId] = useState(initialYearId)

  const breakdownQuery = useQuery({
    queryKey: ["finance-dashboard-breakdown", metric, academicYearId],
    queryFn: () =>
      getFinanceDashboardBreakdown(
        metric,
        academicYearId ? Number(academicYearId) : undefined,
      ),
  })

  const allYearsBreakdownQuery = useQuery({
    queryKey: ["finance-dashboard-breakdown-all-years", metric],
    queryFn: () => getFinanceDashboardBreakdown(metric, undefined),
  })

  const breakdown = breakdownQuery.data as FinanceDashboardBreakdown | undefined
  const items = breakdown?.items ?? []
  const total = breakdown?.total ?? 0
  const allYearsTotal = allYearsBreakdownQuery.data?.total ?? 0

  const [expandedClassKey, setExpandedClassKey] = useState<string | null>(null)
  const [expandedEnrollmentId, setExpandedEnrollmentId] = useState<number | null>(null)

  const statementQuery = useQuery({
    queryKey: ["finance-statement-breakdown", expandedEnrollmentId],
    queryFn: () =>
      getFinanceStatement(expandedEnrollmentId ?? 0, "9999-12-31"),
    enabled: expandedEnrollmentId !== null,
  })
  const statement = statementQuery.data as FinanceStatement | undefined

  const classMap = new Map<string, ClassGroup>()

  for (const item of items) {
    const classKey = `${item.grade}|${item.section ?? ""}|${item.academicYearName}`
    let group = classMap.get(classKey)
    if (!group) {
      group = {
        classKey,
        grade: item.grade,
        section: item.section,
        academicYearName: item.academicYearName,
        total: 0,
        students: [],
      }
      classMap.set(classKey, group)
    }
    group.total += item.amount
    group.students.push(item)
  }
  const classGroups = Array.from(classMap.values())

  const isClassExpanded = (key: string) => expandedClassKey === key
  const isStudentExpanded = (id: number) => expandedEnrollmentId === id

  const classLabel = (g: ClassGroup) =>
    `${g.grade}${g.section ? ` - ${g.section}` : ""}`

  if (breakdownQuery.isLoading) return <LoadingState label="Loading finance breakdown..." />
  if (breakdownQuery.error instanceof Error) {
    return (
      <div className="p-6">
        <PageHeader eyebrow="Finance" title={label} />
        <Alert tone="error">{breakdownQuery.error.message}</Alert>
      </div>
    )
  }

  if (years.length === 0) {
    return (
      <div className="p-6">
        <PageHeader eyebrow="Finance" title={label} />
        <EmptyState title="No academic year created">
          Create an academic year to view finance breakdown data.
        </EmptyState>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title={label}
        description={`Per-class detail for ${label.toLowerCase()}. Expand a class to view its students.`}
        actions={
          <div className="flex items-center gap-3">
            <label className="text-[12px] font-medium text-slate-700">Academic year</label>
            <Select
              value={academicYearId}
              onChange={(event) => setAcademicYearId(event.target.value)}
              className="w-[200px]"
            >
              {years.map((year) => (
                <option key={year.id} value={String(year.id)}>
                  {year.name}
                </option>
              ))}
            </Select>
            <Link
              to="/"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to dashboard
            </Link>
          </div>
        }
      />

      {items.length === 0 ? (
        <EmptyState title="No breakdown available">
          There are no enrollments contributing to {label.toLowerCase()} yet.
        </EmptyState>
      ) : null}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-full text-left text-[13px] border-collapse">
            <thead className="bg-slate-50">
              <tr className="border-b border-slate-200">
                <th className="whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 w-[240px]">
                  Class
                </th>
                <th className="whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 w-[180px]">
                  Academic year
                </th>
                <th className="whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 text-right w-[160px]">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classGroups.map((group) => {
                const classExpanded = isClassExpanded(group.classKey)
                return (
                  <Fragment key={group.classKey}>
                    <tr>
                      <td className="px-3 py-2.5 align-middle text-slate-700 w-[240px]">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedClassKey(
                              classExpanded ? null : group.classKey,
                            )
                          }
                          aria-expanded={classExpanded}
                          className="inline-flex items-center gap-1 w-full text-left font-medium text-slate-800 hover:text-teal-700"
                        >
                          {classExpanded ? (
                            <ChevronDown aria-hidden className="h-4 w-4 shrink-0" />
                          ) : (
                            <ChevronRight aria-hidden className="h-4 w-4 shrink-0" />
                          )}
                          {classLabel(group)}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 align-middle text-slate-700 text-slate-600 w-[180px]">
                        {group.academicYearName}
                      </td>
                      <td className="px-3 py-2.5 align-middle text-slate-700 tnum text-right font-medium w-[160px]">
                        {formatMoney(group.total)}
                      </td>
                    </tr>
                    {classExpanded && (
                      <tr className="border-l-2 border-teal-200">
                        <td colSpan={3} className="pl-4 pt-2 pb-2">
                <table className="w-full min-w-full text-left text-[13px] border-collapse" style={{ tableLayout: "fixed" }}>
                            <thead className="bg-teal-100 border-t border-teal-300">
                              <tr className="border-b border-slate-200">
                                <th className="whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 w-[240px]">
                                  Student
                                </th>
                                <th className="whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 w-[180px]">
                                  Admission no.
                                </th>
                                <th className="whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 w-[120px]">
                                  Status
                                </th>
                                <th className="whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 text-right w-[160px]">
                                  Amount
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {group.students.map((item) => (
                                <StudentRow
                                  key={item.enrollmentId}
                                  item={item}
                                  isExpanded={isStudentExpanded(item.enrollmentId)}
                                  onToggle={() =>
                                    setExpandedEnrollmentId(
                                      isStudentExpanded(item.enrollmentId)
                                        ? null
                                        : item.enrollmentId,
                                    )
                                  }
                                  statement={statement}
                                />
                              ))}
                              <tr className="font-semibold border-t border-slate-200">
                                <td colSpan={3} className="px-3 py-2.5 align-middle text-slate-700 text-right">
                                  Class total
                                </td>
                                <td className="px-3 py-2.5 align-middle text-slate-700 tnum text-right">
                                  {formatMoney(group.total)}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
              <tr className="font-semibold border-t border-slate-200">
                <td colSpan={2} className="px-3 py-2.5 align-middle text-slate-700 text-right">
                  Grand total (selected year)
                </td>
                <td className="px-3 py-2.5 align-middle text-slate-700 tnum text-right">
                  {formatMoney(total)}
                </td>
              </tr>
              <tr className="font-semibold border-t border-slate-200">
                <td colSpan={2} className="px-3 py-2.5 align-middle text-slate-700 text-right">
                  Grand total (all years)
                </td>
                <td className="px-3 py-2.5 align-middle text-slate-700 tnum text-right">
                  {formatMoney(allYearsTotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
