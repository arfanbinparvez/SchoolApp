import { useState, Fragment } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronDown, ChevronRight } from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import {
  getFinanceDashboardBreakdown,
  getFinanceStatement,
  type FinanceDashboardBreakdown,
  type FinanceStatement,
} from "@/lib/api"
import { formatCurrency, formatDate, formatDateTime, formatMoney } from "@/lib/format"

const METRIC_LABELS: Record<string, string> = {
  charges: "Total charges",
  payments: "Collected",
  concessions: "Concessions",
  outstanding: "Outstanding",
}

export function FinanceDashboardBreakdownPage() {
  const [searchParams] = useSearchParams()
  const metric = (searchParams.get("metric") ?? "charges") as
    | "charges"
    | "payments"
    | "concessions"
    | "outstanding"
  const label = searchParams.get("label") ?? METRIC_LABELS[metric]

  const breakdownQuery = useQuery({
    queryKey: ["finance-dashboard-breakdown", metric],
    queryFn: () => getFinanceDashboardBreakdown(metric),
  })

  const breakdown = breakdownQuery.data as FinanceDashboardBreakdown | undefined
  const items = breakdown?.items ?? []
  const total = breakdown?.total ?? 0

  const [expandedEnrollmentId, setExpandedEnrollmentId] = useState<number | null>(null)

  const statementQuery = useQuery({
    queryKey: ["finance-statement-breakdown", expandedEnrollmentId],
    queryFn: () => getFinanceStatement(expandedEnrollmentId ?? 0),
    enabled: expandedEnrollmentId !== null,
  })
  const statement = statementQuery.data as FinanceStatement | undefined

  const isExpanded = (id: number) => expandedEnrollmentId === id

  if (breakdownQuery.isLoading) return <LoadingState label="Loading finance breakdown..." />
  if (breakdownQuery.error instanceof Error) {
    return (
      <div className="p-6">
        <PageHeader eyebrow="Finance" title={label} />
        <Alert tone="error">{breakdownQuery.error.message}</Alert>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title={label}
        description={`Per-enrollment detail for ${label.toLowerCase()}. Click a row to trace how the amount was built.`}
        actions={
          <Link to="/finance" className="inline-flex items-center gap-1 text-[12px] font-medium text-teal-800 hover:underline">
            Back to fee collection
          </Link>
        }
      />

      {items.length === 0 ? (
        <EmptyState title="No breakdown available">
          There are no enrollments contributing to {label.toLowerCase()} yet.
        </EmptyState>
      ) : null}

      <Card>
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <tr>
                <Th className="w-[220px]">Student</Th>
                <Th className="w-[150px]">Admission no.</Th>
                <Th className="w-[150px]">Class</Th>
                <Th className="w-[180px]">Academic year</Th>
                <Th className="text-right w-[160px]">Amount</Th>
              </tr>
            </THead>
            <TBody>
              {items.map((item) => {
                const expanded = isExpanded(item.enrollmentId)
                return (
                  <Fragment key={item.enrollmentId}>
                    <tr>
                      <Td className="w-[220px]">
                        <button
                          type="button"
                          onClick={() => setExpandedEnrollmentId(expanded ? null : item.enrollmentId)}
                          aria-expanded={expanded}
                          className="inline-flex items-center gap-1 w-full text-left font-medium text-slate-800 hover:text-teal-700"
                        >
                          {expanded ? <ChevronDown aria-hidden className="h-4 w-4 shrink-0" /> : <ChevronRight aria-hidden className="h-4 w-4 shrink-0" />}
                          {item.studentName}
                        </button>
                      </Td>
                      <Td className="text-slate-600 w-[150px]">{item.admissionNumber}</Td>
                      <Td className="text-slate-600 w-[150px]">{item.grade}{item.section ? ` - ${item.section}` : ""}</Td>
                      <Td className="text-slate-600 w-[180px]">{item.academicYearName}</Td>
                      <Td className="tnum text-right font-medium w-[160px]">{formatMoney(item.amount)}</Td>
                    </tr>
                    {expanded && statement?.enrollment.id === item.enrollmentId && (
                      <tr className="bg-slate-50">
                        <Td colSpan={5}>
                          <div className="mt-4 grid gap-5 lg:grid-cols-2">
                            <Card>
                              <h3 className="mb-3 text-lg font-semibold">Charges</h3>
                              <Table>
                                <THead><Th>Fee</Th><Th>Date</Th><Th className="text-right">Amount</Th></THead>
                                <TBody>
                                  {statement.charges.length ? (
                                    statement.charges.map((charge) => (
                                      <tr key={charge.id}>
                                        <Td>{charge.feeKindName}</Td>
                                        <Td>{formatDate(charge.chargeDate)}</Td>
                                        <Td className="tnum text-right">{formatCurrency(charge.amount)}</Td>
                                      </tr>
                                    ))
                                  ) : (
                                    <tr><Td colSpan={3} className="text-sm text-slate-500">No charges.</Td></tr>
                                  )}
                                </TBody>
                              </Table>
                            </Card>
                            <Card>
                              <h3 className="mb-3 text-lg font-semibold">Payments</h3>
                              <Table>
                                <THead>
                                  <Th>Fee</Th><Th>Date</Th><Th className="text-right">Amount</Th>
                                  <Th className="text-right">Concession</Th><Th className="text-right">Total</Th>
                                </THead>
                                <TBody>
                                  {statement.payments.length ? (
                                    statement.payments.map((payment) => (
                                      <tr key={payment.id}>
                                        <Td>{payment.feeKindName}</Td>
                                        <Td>{formatDateTime(payment.createdAt)}</Td>
                                        <Td className="tnum text-right">{formatCurrency(payment.amount)}</Td>
                                        <Td className="tnum text-right">
                                          {payment.concessionAmount ? formatCurrency(payment.concessionAmount) : "—"}
                                        </Td>
                                        <Td className="tnum text-right">
                                          {formatCurrency(payment.amount + (payment.concessionAmount ?? 0))}
                                        </Td>
                                      </tr>
                                    ))
                                  ) : (
                                    <tr><Td colSpan={5} className="text-sm text-slate-500">No payments.</Td></tr>
                                  )}
                                </TBody>
                              </Table>
                            </Card>
                          </div>
                          <p className="mt-3 text-xs text-slate-500">
                            Outstanding due for this enrollment:{" "}
                            {formatCurrency(statement.dues.outstandingDues)}
                          </p>
                        </Td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
              <tr className="font-semibold border-t border-slate-200">
                <Td colSpan={4} className="text-right">Grand total</Td>
                <Td className="tnum text-right">{formatMoney(total)}</Td>
              </tr>
            </TBody>
          </Table>
        </div>
      </Card>
    </div>
  )
}
