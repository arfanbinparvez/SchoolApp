import { useEffect, type ReactNode } from "react"
import { Navigate, Route, Routes } from "react-router-dom"
import { AppShell } from "@/components/layout/AppShell"
import { AuthLoadingScreen, LoginPage, RecoverPage, SetupPage } from "@/pages/auth/AuthPages"
import { DashboardPage } from "@/pages/dashboard/DashboardPage"
import { StudentsPage } from "@/pages/students/StudentsPage"
import { StudentDetailPage } from "@/pages/students/StudentDetailPage"
import { DiscontinuedStudentsPage } from "@/pages/students/DiscontinuedStudentsPage"
import { DiscontinuedStudentDetailPage } from "@/pages/students/DiscontinuedStudentDetailPage"
import { PassedOutStudentsPage } from "@/pages/students/PassedOutStudentsPage"
import { ClassDetailPage } from "@/pages/classes/ClassDetailPage"
import { ClassesPage } from "@/pages/classes/ClassesPage"
import { ClassRosterPage } from "@/pages/classes/ClassRosterPage"
import { NewClassPage } from "@/pages/classes/NewClassPage"
import { AdmissionsPage } from "@/pages/admissions/AdmissionsPage"
import { InternalMovementPage } from "@/pages/admissions/InternalMovementPage"
import { PromotionsPage } from "@/pages/promotions/PromotionsPage"
import { FinancePage } from "@/pages/finance/FinancePage"
import { FinanceDashboardBreakdownPage } from "@/pages/finance/FinanceDashboardBreakdownPage"
import { FeeKindsPage } from "@/pages/finance/FeeKindsPage"
import { FeeStructuresPage } from "@/pages/finance/FeeStructuresPage"
import { ConcessionsPage } from "@/pages/finance/ConcessionsPage"
import { PreviousBalancePage } from "@/pages/finance/PreviousBalancePage"
import { ReportsPage } from "@/pages/reports/ReportsPage"
import { SettingsPage } from "@/pages/settings/SettingsPage"
import { AuditActivityPage } from "@/pages/settings/AuditActivityPage"
import { AccessPage } from "@/pages/settings/AccessPage"
import { TransportPage } from "@/pages/transport/TransportPage"
import { useAuth } from "@/lib/auth"
import { createBackup, getLatestBackup } from "@/lib/api"

function ProtectedLayout() {
  const { ready, user, setupRequired } = useAuth()
  if (!ready) return <AuthLoadingScreen />
  if (setupRequired) return <Navigate to="/setup" replace />
  if (!user) return <Navigate to="/login" replace />
  return <AppShell />
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { ready, user, setupRequired } = useAuth()
  if (!ready) return <AuthLoadingScreen />
  if (user && !setupRequired) return <Navigate to="/" replace />
  return children
}

export default function App() {
  useEffect(() => {
    const desktop = window.desktop
    const onPrompt = desktop?.onExitBackupPrompt
    const done = desktop?.exitBackupDone
    if (!onPrompt || !done) return

    return onPrompt(async () => {
      try {
        // Silent exit backup: only when the newest backup is older than ~20h.
        const latest = await getLatestBackup()
        const lastBackupMs = latest.createdAt ? new Date(latest.createdAt).getTime() : 0
        const isStale = Date.now() - lastBackupMs > 20 * 60 * 60 * 1000
        if (isStale) {
          await createBackup()
        }
      } catch {
        // No permission, backend down, or backup failed — exit anyway.
      }
      done()
    })
  }, [])

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route path="/setup" element={<SetupPage />} />
      <Route
        path="/recover"
        element={
          <GuestOnly>
            <RecoverPage />
          </GuestOnly>
        }
      />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/students/discontinued" element={<DiscontinuedStudentsPage />} />
        <Route path="/students/pass-out" element={<PassedOutStudentsPage />} />
        <Route path="/students/discontinued/:studentId" element={<DiscontinuedStudentDetailPage />} />
        <Route path="/students/:id" element={<StudentDetailPage />} />
        <Route path="/classes" element={<ClassesPage />} />
        <Route path="/classes/new" element={<NewClassPage />} />
        <Route path="/classes/:id" element={<ClassDetailPage />} />
        <Route path="/class-roster" element={<ClassRosterPage />} />
        <Route path="/admissions" element={<AdmissionsPage />} />
        <Route path="/admissions/internal-movement" element={<InternalMovementPage />} />
        <Route path="/promotions" element={<PromotionsPage />} />
        <Route path="/finance" element={<FinancePage />} />
        <Route path="/finance/dashboard-breakdown" element={<FinanceDashboardBreakdownPage />} />
        <Route path="/finance/fee-statement" element={<FinancePage statementOnly />} />
        <Route path="/finance/fee-kinds" element={<FeeKindsPage />} />
        <Route path="/finance/fee-structures" element={<FeeStructuresPage />} />
        <Route path="/finance/concessions" element={<ConcessionsPage />} />
        <Route path="/finance/previous-balance" element={<PreviousBalancePage />} />
        <Route path="/finance/fee-payments" element={<Navigate to="/finance" replace />} />
        <Route path="/transport" element={<TransportPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/audit" element={<AuditActivityPage />} />
        <Route path="/settings/access" element={<AccessPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
