import { useQuery } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, LoadingState } from "@/components/ui/alert"
import { StatCard } from "@/components/ui/card"
import { getAdminReport } from "@/lib/api"

export function ReportsPage() {
  const reportQuery = useQuery({ queryKey: ["admin-report"], queryFn: getAdminReport })
  const report = reportQuery.data

  return (
    <div>
      <PageHeader
        eyebrow="Reports"
        title={report?.title ?? "Admin summary"}
        description={report?.description ?? "School-wide counts used for office reporting."}
      />

      {reportQuery.isLoading ? <LoadingState label="Loading report..." /> : null}
      {reportQuery.error instanceof Error ? <Alert tone="error">{reportQuery.error.message}</Alert> : null}

      {report ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Students" value={String(report.totalStudents ?? 0)} />
          <StatCard label="Active enrollments" value={String(report.activeEnrollments ?? 0)} />
          <StatCard label="Families" value={String(report.totalFamilies ?? 0)} />
          <StatCard label="Classes" value={String(report.totalClasses ?? 0)} />
          <StatCard label="Academic years" value={String(report.totalAcademicYears ?? 0)} />
          <StatCard label="Users" value={String(report.totalUsers ?? 0)} />
          <StatCard label="Routes" value={String(report.totalRoutes ?? 0)} />
          <StatCard label="Fee types" value={String(report.totalFeeKinds ?? 0)} />
        </div>
      ) : null}
    </div>
  )
}
