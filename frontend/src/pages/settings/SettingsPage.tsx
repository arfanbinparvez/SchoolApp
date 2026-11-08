import { useEffect, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { DateInput, Field, Input } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { CheckCircle2, School, User, GraduationCap, Database, Shield, Clock, Edit3, Save } from "lucide-react"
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

function SectionIcon({ icon: Icon, accent }: { icon: React.ComponentType<{ className?: string }>; accent: string }) {
  return (
    <div className={`inline-flex items-center justify-center h-8 w-8 rounded-lg ${accent} text-slate-900`}>
      <Icon className="h-4 w-4" />
    </div>
  )
}

function CardSection({
  title,
  icon: Icon,
  accent,
  description,
  children,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card className="relative overflow-hidden">
      <div className="absolute -inset-1 bg-gradient-to-b from-slate-50 to-transparent pointer-events-none"></div>
      <div className="relative z-10 border-l-2 border-l-slate-200">
        <header className="flex items-center gap-3 pt-5 pb-2 px-5">
          <SectionIcon icon={Icon} accent={accent} />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {description && <p className="text-[12px] text-slate-500">{description}</p>}
          </div>
        </header>
        <div className="px-5 pb-5">{children}</div>
      </div>
    </Card>
  )
}

export function SettingsPage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<SchoolProfile>(defaultProfile)
  const [profileSaved, setProfileSaved] = useState(false)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [editingProfile, setEditingProfile] = useState(false)
  const [yearName, setYearName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  useEffect(() => {
    try {
      const stored = localStorage.getItem(PROFILE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        const savedTimestamp = localStorage.getItem(`${PROFILE_KEY}.savedAt`)
        setProfile({ ...defaultProfile, ...parsed })
        if (parsed.schoolName || parsed.location || parsed.contact) {
          setProfileSaved(true)
          setSavedAt(savedTimestamp ? new Date(savedTimestamp) : null)
        }
      }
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

  const handleSaveProfile = (event: React.FormEvent) => {
    event.preventDefault()
    const now = new Date()
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
    localStorage.setItem(`${PROFILE_KEY}.savedAt`, now.toISOString())
    window.dispatchEvent(new Event("schoolapp:profile-updated"))
    setProfileSaved(true)
    setSavedAt(now)
    setEditingProfile(false)
  }

  const handleEditProfile = () => {
    setEditingProfile(true)
  }

  const savedLabel = savedAt
    ? `Saved ${savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "Not yet saved"

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <PageHeader eyebrow="Settings" title="System preferences" description="Account details, academic years, backups, and recent audit activity." />

      <CardSection
        title="School profile"
        icon={School}
        accent="bg-teal-100 text-teal-700"
        description="Saved on this computer only. There is no school-profile API yet."
      >
        <form className="mt-1 space-y-3" onSubmit={handleSaveProfile}>
          <Field label="School name">
            <Input
              value={profile.schoolName}
              onChange={(event) => setProfile((current) => ({ ...current, schoolName: event.target.value }))}
              disabled={!editingProfile}
              placeholder="e.g. Springfield High"
            />
          </Field>
          <Field label="Location">
            <Input
              value={profile.location}
              onChange={(event) => setProfile((current) => ({ ...current, location: event.target.value }))}
              disabled={!editingProfile}
              placeholder="City, Country"
            />
          </Field>
          <Field label="Contact">
            <Input
              value={profile.contact}
              onChange={(event) => setProfile((current) => ({ ...current, contact: event.target.value }))}
              disabled={!editingProfile}
              placeholder="office@school.edu"
            />
          </Field>

          {profileSaved && (
            <Alert tone="success" title="Profile saved">
              Your school profile has been saved locally on this device.
              <span className="block mt-1 text-[12px] text-emerald-700">{savedLabel}</span>
            </Alert>
          )}

          <div className="flex items-center gap-2">
            {editingProfile ? (
              <>
                <Button type="submit" disabled={!profile.schoolName.trim()}>
                  <Save className="h-4 w-4 mr-2" /> Save changes
                </Button>
                <Button variant="outline" size="sm" onClick={() => setEditingProfile(false)}>
                  Cancel
                </Button>
              </>
            ) : profileSaved ? (
              <>
                <Badge tone="success">
                  <CheckCircle2 className="h-3 w-3 mr-1.5" /> Saved
                </Badge>
                <Button variant="outline" size="sm" onClick={handleEditProfile}>
                  <Edit3 className="h-4 w-4 mr-2" /> Edit
                </Button>
              </>
            ) : (
              <Button type="submit" disabled={!profile.schoolName.trim()}>
                <Save className="h-4 w-4 mr-2" /> Save profile
              </Button>
            )}
          </div>
        </form>
      </CardSection>

      <div className="grid gap-5 lg:grid-cols-2">
        <CardSection
          title="Signed-in account"
          icon={User}
          accent="bg-indigo-100 text-indigo-700"
          description="Your account credentials and role."
        >
          <dl className="mt-1 space-y-2 text-sm">
            <Row label="Username" value={user?.username ?? "—"} />
            <Row label="Full name" value={user?.fullName ?? "—"} />
            <Row label="Role" value={formatRoleLabel(user?.roleName)} />
            <Row label="Permissions" value={String(user?.permissions.length ?? 0)} />
          </dl>
        </CardSection>

        <CardSection
          title="Academic years"
          icon={GraduationCap}
          accent="bg-amber-100 text-amber-700"
          description="Manage the school's academic terms."
        >
          <form className="mt-1 space-y-3" onSubmit={(event) => { event.preventDefault(); yearMutation.mutate() }}>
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
              {yearMutation.isPending ? "Adding..." : "Add year"}
            </Button>
          </form>
          <div className="mt-4">
            {yearsQuery.isLoading ? <LoadingState label="Loading years..." /> : null}
            {yearsQuery.error instanceof Error ? <Alert tone="warning">{yearsQuery.error.message}</Alert> : null}
            {(yearsQuery.data ?? []).length === 0 && !yearsQuery.isLoading && !yearsQuery.error ? (
              <EmptyState title="No academic years yet">Add your first academic year above.</EmptyState>
            ) : null}
            {(yearsQuery.data ?? []).map((year) => (
              <div key={year.id} className="mt-2 flex items-center justify-between rounded-xl bg-white border border-slate-200 px-3 py-2 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{year.name}</p>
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
        </CardSection>

        <CardSection
          title="Backup"
          icon={Database}
          accent="bg-rose-100 text-rose-700"
          description="Create a server-side database backup."
        >
          <p className="mt-1 text-sm text-slate-500">
            Restore still requires an administrator with the backup file path.
          </p>
          <Button className="mt-4" onClick={() => backupMutation.mutate()} disabled={backupMutation.isPending}>
            {backupMutation.isPending ? "Creating backup…" : "Create backup"}
          </Button>
          {backupMutation.error instanceof Error ? (
            <div className="mt-3"><Alert tone="error">{backupMutation.error.message}</Alert></div>
          ) : null}
          {backupMutation.data ? (
            <div className="mt-3">
              <Alert tone="success" title="Backup created">
                {backupMutation.data.fileName} at {backupMutation.data.createdAt}
              </Alert>
            </div>
          ) : null}
        </CardSection>
      </div>

      <CardSection
        title="Roles"
        icon={Shield}
        accent="bg-slate-100 text-slate-700"
        description="System roles available in your account."
      >
        {rolesQuery.isLoading ? <LoadingState label="Loading roles..." /> : null}
        {rolesQuery.error instanceof Error ? <Alert tone="warning">{rolesQuery.error.message}</Alert> : null}
        {(rolesQuery.data ?? []).length === 0 && !rolesQuery.isLoading ? (
          <EmptyState title="No roles visible">You may not have permission to view roles.</EmptyState>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {(rolesQuery.data ?? []).map((role) => (
            <Badge key={role.id}>{role.name}</Badge>
          ))}
        </div>
      </CardSection>

      <CardSection
        title="Recent audit activity"
        icon={Clock}
        accent="bg-slate-100 text-slate-700"
        description="Last 20 audit log entries."
      >
        {auditQuery.isLoading ? <LoadingState label="Loading audit log..." /> : null}
        {auditQuery.error instanceof Error ? <Alert tone="warning">{auditQuery.error.message}</Alert> : null}
        {(auditQuery.data ?? []).length > 0 ? (
          <Table className="mt-3">
            <THead>
              <Th>When</Th>
              <Th>Action</Th>
              <Th>Table</Th>
              <Th>Row</Th>
            </THead>
            <TBody>
              {(auditQuery.data ?? []).map((entry) => (
                <tr key={entry.id} className="text-sm">
                  <Td>{formatDateTime(entry.occurredAt)}</Td>
                  <Td className="font-medium text-slate-700">{entry.action}</Td>
                  <Td>{entry.tableName}</Td>
                  <Td className="tnum">{entry.rowId}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : null}
        {(auditQuery.data ?? []).length === 0 && !auditQuery.isLoading && !auditQuery.error ? (
          <EmptyState title="No audit activity yet">Recent actions will appear here.</EmptyState>
        ) : null}
      </CardSection>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-white border border-slate-200 px-3 py-2">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  )
}
