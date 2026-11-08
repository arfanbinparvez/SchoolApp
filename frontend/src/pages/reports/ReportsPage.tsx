import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Users, Wallet, Building2, ChevronRight } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, LoadingState } from "@/components/ui/alert"
import { Card, CardHeader, StatCard } from "@/components/ui/card"
import { getAdminReport, getFinanceDashboardSummary } from "@/lib/api"
import { formatMoney, percent } from "@/lib/format"

export function ReportsPage() {
  const reportQuery = useQuery({ queryKey: ["admin-report"], queryFn: getAdminReport })
  const financeQuery = useQuery({ queryKey: ["finance-report"], queryFn: getFinanceDashboardSummary })
  const report = reportQuery.data
  const finance = financeQuery.data

  return (
    <div>
      <PageHeader
        eyebrow="Reports"
        title={report?.title ?? "School reports"}
        description={report?.description ?? "School-wide counts used for office reporting."}
      />

      {reportQuery.isLoading || financeQuery.isLoading ? <LoadingState label="Loading report..." /> : null}
      {reportQuery.error instanceof Error ? <Alert tone="error">{reportQuery.error.message}</Alert> : null}
      {financeQuery.error instanceof Error ? <Alert tone="warning">Finance summary unavailable: {financeQuery.error.message}</Alert> : null}

      {report ? (
        <div className="space-y-4">
          <Card className="p-0 border border-slate-200 rounded-xl">
            <CardHeader
              title={
                <>
                  <Users className="h-4 w-4 mr-2 text-teal-600" /> Students &amp; enrollments
                </>
              }
              aside={
                <Link
                  to="/students"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-teal-800 hover:underline"
                >
                  View students
                  <ChevronRight aria-hidden className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 p-4">
              <StatCard label="Total students" value={String(report.totalStudents ?? 0)} />
              <StatCard label="Active enrollments" value={String(report.activeEnrollments ?? 0)} />
              <StatCard label="Families" value={String(report.totalFamilies ?? 0)} />
              <StatCard label="Classes" value={String(report.totalClasses ?? 0)} />
            </div>
          </Card>

          <Card className="p-0 border border-slate-200 rounded-xl">
            <CardHeader
              title={
                <>
                  <Wallet className="h-4 w-4 mr-2 text-teal-600" /> Fee money
                </>
              }
              aside={
                <Link
                  to="/finance"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-teal-800 hover:underline"
                >
                  Fee collection
                  <ChevronRight aria-hidden className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="p-4">
              {finance ? (
                <>
                  {finance.outstandingDues > 0 ? (
                    <div className="mb-3">
                      <Alert
                        tone="warning"
                        title="Attention needed: Pending dues"
                      >
                        <p className="mt-1">
                          ₹{finance.outstandingDues.toLocaleString("en-IN")} is still outstanding across
                          enrollments. Record payments to clear dues.
                        </p>
                      </Alert>
                    </div>
                  ) : null}

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 mb-4">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Total charged</p>
                      <p className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-slate-900">
                        {formatMoney(finance.totalCharges)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Collected</p>
                      <p className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-teal-700">
                        {formatMoney(finance.totalPayments)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Concession given</p>
                      <p className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-slate-700">
                        {formatMoney(finance.totalConcessions)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Still outstanding</p>
                      <p className={`tnum mt-0.5 text-[17px] font-semibold leading-6 ${
                        finance.outstandingDues > 0 ? "text-amber-700" : "text-teal-700"
                      }`}>
                        {formatMoney(finance.outstandingDues)}
                      </p>
                    </div>
                  </dl>

                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100 mb-1">
                    <div className="h-full bg-teal-700" style={{ width: `${finance.collectionRate}%` }} />
                    <div className="h-full bg-amber-400" style={{ width: `${Math.max(0, 100 - finance.collectionRate)}%` }} />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="tnum">Settled {percent(finance.collectionRate)}</span>
                    <span className="tnum">Outstanding {percent(Math.max(0, 100 - finance.collectionRate))}</span>
                  </div>

                  <div className="mt-4">
                    <p className="text-[11px] font-medium text-slate-500">Top outstanding enrollments</p>
                    <p className="mt-1 text-[12px] text-slate-500">Open Fee collection to review and record pending payments.</p>
                  </div>
                </>
              ) : (
                <p className="p-4 text-[12px] text-slate-500 text-center">Finance summary unavailable.</p>
              )}
            </div>
          </Card>

          <Card className="p-0 border border-slate-200 rounded-xl">
            <CardHeader
              title={
                <>
                  <Building2 className="h-4 w-4 mr-2 text-slate-600" /> Operations
                </>
              }
            />
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 p-4">
              <StatCard label="Users" value={String(report.totalUsers ?? 0)} />
              <StatCard label="Routes" value={String(report.totalRoutes ?? 0)} />
              <StatCard label="Fee types" value={String(report.totalFeeKinds ?? 0)} />
              <StatCard label="Academic years" value={String(report.totalAcademicYears ?? 0)} />
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  )
}
