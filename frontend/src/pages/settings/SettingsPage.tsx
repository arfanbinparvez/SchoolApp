import { useEffect, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { DateInput, Field, Input } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { createBackup, createYear, listAudit, listRoles, listYears, makeYearCurrent } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { asBool, formatDate, formatDateTime, formatRoleLabel } from "@/lib/format"

const PROFILE_KEY = "schoolapp.profile"

type SchoolProfile = {
  schoolName: string
  location: string
  contact: string
}

const defaultProfile: SchoolProfile = {
  schoolName: "SchoolApp Academy",
  location: "",
  contact: "",
}

export function SettingsPage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<SchoolProfile>(defaultProfile)
  const [saved, setSaved] = useState(false)
  const [yearName, setYearName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  useEffect(() => {
    try {
      const stored = localStorage.getItem(PROFILE_KEY)
      if (stored) setProfile({ ...defaultProfile, ...JSON.parse(stored) })
    } catch {
      setProfile(defaultProfile)
    }
  }, [])

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const rolesQuery = useQuery({ queryKey: ["roles"], queryFn: listRoles })
  const auditQuery = useQuery({ queryKey: ["audit"], queryFn: () => listAudit({ limit: 20 }) })

  const yearMutation = useMutation({
    mutationFn: () => createYear({ name: yearName, startDate, endDate }),
    onSuccess: () => {
      setYearName("")
      setStartDate("")
      setEndDate("")
      void yearsQuery.refetch()
    },
  })
  const currentMutation = useMutation({
    mutationFn: makeYearCurrent,
    onSuccess: () => void yearsQuery.refetch(),
  })
  const backupMutation = useMutation({ mutationFn: createBackup })

  return (
    <div>
      <PageHeader eyebrow="Settings" title="System preferences" description="Account details, academic years, backups, and recent audit activity." />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-semibold">Signed-in account</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="Username" value={user?.username ?? "—"} />
            <Row label="Full name" value={user?.fullName ?? "—"} />
            <Row label="Role" value={formatRoleLabel(user?.roleName)} />
            <Row label="Permissions" value={String(user?.permissions.length ?? 0)} />
          </dl>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">School profile</h2>
          <p className="mt-1 text-sm text-slate-500">Saved on this computer only. There is no school-profile API yet.</p>
          <form
            className="mt-4 space-y-3"
            onSubmit={(event) => {
              event.preventDefault()
              localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
              window.dispatchEvent(new Event("schoolapp:profile-updated"))
              setSaved(true)
            }}
          >
            <Field label="School name">
              <Input value={profile.schoolName} onChange={(event) => setProfile((current) => ({ ...current, schoolName: event.target.value }))} />
            </Field>
            <Field label="Location">
              <Input value={profile.location} onChange={(event) => setProfile((current) => ({ ...current, location: event.target.value }))} />
            </Field>
            <Field label="Contact">
              <Input value={profile.contact} onChange={(event) => setProfile((current) => ({ ...current, contact: event.target.value }))} />
            </Field>
            {saved ? <Alert tone="success">Profile saved on this device.</Alert> : null}
            <Button type="submit">Save profile</Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Academic years</h2>
          <form
            className="mt-4 space-y-3"
            onSubmit={(event) => {
              event.preventDefault()
              yearMutation.mutate()
            }}
          >
            <Field label="Name">
              <Input value={yearName} onChange={(event) => setYearName(event.target.value)} placeholder="2026-2027" required />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start">
                <DateInput value={startDate} onChange={setStartDate} required />
              </Field>
              <Field label="End">
                <DateInput value={endDate} onChange={setEndDate} required />
              </Field>
            </div>
            {yearMutation.error instanceof Error ? <Alert tone="error">{yearMutation.error.message}</Alert> : null}
            <Button type="submit" disabled={yearMutation.isPending}>
              {yearMutation.isPending ? "Saving..." : "Add year"}
            </Button>
          </form>
          <div className="mt-4">
            {yearsQuery.isLoading ? <LoadingState /> : null}
            {yearsQuery.error instanceof Error ? <Alert tone="warning">{yearsQuery.error.message}</Alert> : null}
            {(yearsQuery.data ?? []).map((year) => (
              <div key={year.id} className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <div>
                  <p className="font-medium">{year.name}</p>
                  <p className="text-xs text-slate-500">
                    {formatDate(year.startDate)} – {formatDate(year.endDate)}
                  </p>
                </div>
                {asBool(year.isCurrent, year.current) ? (
                  <Badge tone="success">Current</Badge>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => currentMutation.mutate(year.id)}>
                    Make current
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Backup</h2>
          <p className="mt-1 text-sm text-slate-500">Create a server-side database backup. Restore still requires an administrator with the backup file path.</p>
          <Button className="mt-4" onClick={() => backupMutation.mutate()} disabled={backupMutation.isPending}>
            {backupMutation.isPending ? "Creating backup..." : "Create backup"}
          </Button>
          {backupMutation.error instanceof Error ? <div className="mt-3"><Alert tone="error">{backupMutation.error.message}</Alert></div> : null}
          {backupMutation.data ? (
            <div className="mt-3">
              <Alert tone="success" title="Backup created">
                {backupMutation.data.fileName} at {backupMutation.data.createdAt}
              </Alert>
            </div>
          ) : null}
        </Card>
      </div>

      <Card className="mt-5">
        <h2 className="text-lg font-semibold">Roles</h2>
        {rolesQuery.isLoading ? <LoadingState label="Loading roles..." /> : null}
        {rolesQuery.error instanceof Error ? <Alert tone="warning">{rolesQuery.error.message}</Alert> : null}
        {(rolesQuery.data ?? []).length === 0 && !rolesQuery.isLoading ? <EmptyState title="No roles visible">You may not have permission to view roles.</EmptyState> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {(rolesQuery.data ?? []).map((role) => (
            <Badge key={role.id}>{role.name}</Badge>
          ))}
        </div>
      </Card>

      <Card className="mt-5">
        <h2 className="mb-3 text-lg font-semibold">Recent audit activity</h2>
        {auditQuery.isLoading ? <LoadingState label="Loading audit log..." /> : null}
        {auditQuery.error instanceof Error ? <Alert tone="warning">{auditQuery.error.message}</Alert> : null}
        {(auditQuery.data ?? []).length > 0 ? (
          <Table>
            <THead>
              <Th>When</Th>
              <Th>Action</Th>
              <Th>Table</Th>
              <Th>Row</Th>
            </THead>
            <TBody>
              {(auditQuery.data ?? []).map((entry) => (
                <tr key={entry.id}>
                  <Td>{formatDateTime(entry.occurredAt)}</Td>
                  <Td>{entry.action}</Td>
                  <Td>{entry.tableName}</Td>
                  <Td>{entry.rowId}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : null}
      </Card>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-3 py-2">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  )
}
