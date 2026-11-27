import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, LoadingState } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field, Input } from "@/components/ui/input"
import { School, Database, Shield, Clock, Save, FolderOpen, Folder, ArrowUp, Edit3, FileText, RotateCcw, Info } from "lucide-react"
import {
  browseDirectories,
  createBackup,
  getSchoolProfile,
  listRoles,
  pickBackupDirectoryNative,
  pickBackupFileNative,
  restoreBackup,
  saveSchoolProfile,
  type SchoolProfilePayload,
} from "@/lib/api"
import { useAuth } from "@/lib/auth"

type ProfileForm = {
  schoolName: string
  schoolCode: string
  address: string
  phone: string
  email: string
  backupDirectory: string
  autoBackupTime: string
}

const emptyProfile: ProfileForm = {
  schoolName: "",
  schoolCode: "",
  address: "",
  phone: "",
  email: "",
  backupDirectory: "",
  autoBackupTime: "02:30",
}

function toForm(profile: {
  schoolName?: string | null
  schoolCode?: string | null
  address?: string | null
  phone?: string | null
  email?: string | null
  backupDirectory?: string | null
  autoBackupTime?: string | null
}): ProfileForm {
  return {
    schoolName: profile.schoolName ?? "",
    schoolCode: profile.schoolCode ?? "",
    address: profile.address ?? "",
    phone: profile.phone ?? "",
    email: profile.email ?? "",
    backupDirectory: profile.backupDirectory ?? "",
    autoBackupTime: profile.autoBackupTime ?? "02:30",
  }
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
  actions,
  children,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  description?: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card className="relative overflow-hidden">
      <div className="absolute -inset-1 bg-gradient-to-b from-slate-50 to-transparent pointer-events-none"></div>
      <div className="relative z-10 border-l-2 border-l-slate-200">
        <header className="flex items-center gap-3 pt-5 pb-2 px-5">
          <SectionIcon icon={Icon} accent={accent} />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {description && <p className="text-[12px] text-slate-500">{description}</p>}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </header>
        <div className="px-5 pb-5">{children}</div>
      </div>
    </Card>
  )
}

export function SettingsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const canManageSettings = (user?.permissions ?? []).includes("SETTINGS_MANAGE")
  const canManageBackup = (user?.permissions ?? []).includes("BACKUP_MANAGE")

  const [profile, setProfile] = useState<ProfileForm>(emptyProfile)
  const [editingProfile, setEditingProfile] = useState(false)
  const [folderPickerOpen, setFolderPickerOpen] = useState(false)
  const [pickerMode, setPickerMode] = useState<"directory" | "file">("directory")
  const [browsePath, setBrowsePath] = useState("")
  const [restoreFile, setRestoreFile] = useState("")
  const [backupPassphrase, setBackupPassphrase] = useState("")
  const [restorePassphrase, setRestorePassphrase] = useState("")

  const profileQuery = useQuery({ queryKey: ["school-profile"], queryFn: getSchoolProfile })

  useEffect(() => {
    if (profileQuery.data) {
      setProfile(toForm(profileQuery.data))
    }
  }, [profileQuery.data])

  const rolesQuery = useQuery({ queryKey: ["roles"], queryFn: listRoles })
  const canManageRoles = (user?.roleName ?? "") === "Admin"
  const browseQuery = useQuery({
    queryKey: ["browse-directories", browsePath, pickerMode],
    queryFn: () => browseDirectories(browsePath || undefined, pickerMode === "file"),
    enabled: folderPickerOpen && canManageSettings,
  })

  const backupMutation = useMutation({
    mutationFn: () => createBackup(backupPassphrase.trim() || undefined),
    onSuccess: () => setBackupPassphrase(""),
  })
  const restoreMutation = useMutation({
    mutationFn: (payload: { backupFile: string; passphrase?: string }) =>
      restoreBackup({ ...payload, confirm: true }),
  })

  const profileMutation = useMutation({
    mutationFn: (payload: SchoolProfilePayload) => saveSchoolProfile(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["school-profile"] })
      setEditingProfile(false)
    },
  })

  const handleSaveProfile = (event: React.FormEvent) => {
    event.preventDefault()
    profileMutation.mutate({
      schoolName: profile.schoolName.trim(),
      schoolCode: profile.schoolCode.trim() || undefined,
      address: profile.address.trim() || undefined,
      phone: profile.phone.trim() || undefined,
      email: profile.email.trim() || undefined,
      backupDirectory: profile.backupDirectory.trim() || undefined,
      autoBackupTime: profile.autoBackupTime || undefined,
    })
  }

  const openFolderPicker = async () => {
    if (window.desktop?.pickBackupFolder) {
      const selected = await window.desktop.pickBackupFolder()
      if (selected) {
        setProfile((current) => ({ ...current, backupDirectory: selected }))
      }
      return
    }
    try {
      const picked = await pickBackupDirectoryNative()
      if (picked.path) {
        setProfile((current) => ({ ...current, backupDirectory: picked.path! }))
      }
      return
    } catch {
      // Native picker unavailable — fall back to the in-app browser below.
    }
    setPickerMode("directory")
    setBrowsePath(profile.backupDirectory.trim())
    setFolderPickerOpen(true)
  }

  const openFilePicker = async () => {
    if (window.desktop?.pickBackupFile) {
      const selected = await window.desktop.pickBackupFile()
      if (selected) {
        setRestoreFile(selected)
      }
      return
    }
    try {
      const picked = await pickBackupFileNative()
      if (picked.path) {
        setRestoreFile(picked.path)
      }
      return
    } catch {
      // Native picker unavailable — fall back to the in-app browser below.
    }
    setPickerMode("file")
    setBrowsePath(restoreFile ? restoreFile.replace(/[\\/][^\\/]*$/, "") : "")
    setFolderPickerOpen(true)
  }

  const handleSelectFolder = () => {
    const selected = browseQuery.data?.current || browsePath
    if (selected) {
      setProfile((current) => ({ ...current, backupDirectory: selected }))
    }
    setFolderPickerOpen(false)
  }

  const handleSelectBackupFile = (filePath: string) => {
    setRestoreFile(filePath)
    setFolderPickerOpen(false)
  }

  const handleCancelEdit = () => {
    if (profileQuery.data) {
      setProfile(toForm(profileQuery.data))
    }
    setEditingProfile(false)
  }

  const handleRestore = () => {
    const file = restoreFile.trim()
    if (!file) return
    if (!window.confirm(
      "Restore this backup? The current database will be overwritten with the contents of the backup file. This cannot be undone."
    )) {
      return
    }
    restoreMutation.mutate({
      backupFile: file,
      passphrase: restorePassphrase.trim() || undefined,
    })
  }

  const handleSaveBackupLocation = () => {
    profileMutation.mutate({
      schoolName: profile.schoolName.trim(),
      schoolCode: profile.schoolCode.trim() || undefined,
      address: profile.address.trim() || undefined,
      phone: profile.phone.trim() || undefined,
      email: profile.email.trim() || undefined,
      backupDirectory: profile.backupDirectory.trim() || undefined,
      autoBackupTime: profile.autoBackupTime || undefined,
    })
  }

  const profileSaved = !!profileQuery.data && !!profileQuery.data.schoolName?.trim()
  const backupDirConfigured = !!profileQuery.data?.backupDirectory?.trim()
  const profileFieldsDisabled =
    !canManageSettings || profileMutation.isPending || (profileSaved && !editingProfile)

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <PageHeader eyebrow="Settings" title="System preferences" description="School profile, backups, roles and users, and activity." />

      <CardSection
        title="School profile"
        icon={School}
        accent="bg-teal-100 text-teal-700"
        description="Stored in the school database and shared by every signed-in user."
        actions={
          canManageSettings && profileSaved && !editingProfile ? (
            <Button variant="outline" size="sm" onClick={() => setEditingProfile(true)}>
              <Edit3 className="h-4 w-4 mr-2" /> Edit
            </Button>
          ) : null
        }
      >
        {profileQuery.isLoading ? <LoadingState label="Loading school profile..." /> : null}
        {profileQuery.error instanceof Error ? <Alert tone="warning">{profileQuery.error.message}</Alert> : null}
        {!profileQuery.isLoading && !profileQuery.error ? (
          <form className="mt-1 space-y-3" onSubmit={handleSaveProfile}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="School name">
                <Input
                  value={profile.schoolName}
                  onChange={(event) => setProfile((current) => ({ ...current, schoolName: event.target.value }))}
                  disabled={profileFieldsDisabled}
                  placeholder="e.g. Springfield High"
                  required
                />
              </Field>
              <Field label="School code">
                <Input
                  value={profile.schoolCode}
                  onChange={(event) => setProfile((current) => ({ ...current, schoolCode: event.target.value }))}
                  disabled={profileFieldsDisabled}
                  placeholder="e.g. SCH-001"
                />
              </Field>
            </div>
            <Field label="Address">
              <Input
                value={profile.address}
                onChange={(event) => setProfile((current) => ({ ...current, address: event.target.value }))}
                disabled={profileFieldsDisabled}
                placeholder="Street, City, Country"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Phone">
                <Input
                  value={profile.phone}
                  onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))}
                  disabled={profileFieldsDisabled}
                  placeholder="+1 555 000 0000"
                />
              </Field>
              <Field label="Email">
                <Input
                  value={profile.email}
                  onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))}
                  disabled={profileFieldsDisabled}
                  placeholder="office@school.edu"
                />
              </Field>
            </div>

            {profileMutation.error instanceof Error ? <Alert tone="error">{profileMutation.error.message}</Alert> : null}
            {profileMutation.isSuccess ? (
              <Alert tone="success" title="Profile saved">
                Your school profile has been updated for all users.
              </Alert>
            ) : null}

            {!canManageSettings ? (
              <p className="text-[12px] text-slate-500">You need the Settings manage permission to edit the school profile.</p>
            ) : null}

            {canManageSettings && (!profileSaved || editingProfile) ? (
              <div className="flex items-center gap-2">
                <Button type="submit" disabled={!profile.schoolName.trim() || profileMutation.isPending}>
                  <Save className="h-4 w-4 mr-2" /> {profileMutation.isPending ? "Saving..." : "Save profile"}
                </Button>
                {editingProfile ? (
                  <Button variant="outline" size="sm" onClick={handleCancelEdit}>
                    Cancel
                  </Button>
                ) : null}
              </div>
            ) : null}
          </form>
        ) : null}
      </CardSection>

      <div className="grid gap-5 lg:grid-cols-2">
        <CardSection
          title="Backup"
          icon={Database}
          accent="bg-rose-100 text-rose-700"
          description="Create a database backup and choose where backup files are stored."
        >
          <div className="mt-1 space-y-3">
            <div>
              <p className="text-[12px] font-medium text-slate-500">Backup location</p>
              <p className="mt-0.5 break-all rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[13px] text-slate-700">
                {profile.backupDirectory.trim() || "Default folder next to the backend (backups/)"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={openFolderPicker}
                disabled={!canManageSettings}
              >
                <FolderOpen className="h-4 w-4 mr-2" />
                Choose folder...
              </Button>
              {canManageSettings ? (
                <Button
                  size="sm"
                  onClick={handleSaveBackupLocation}
                  disabled={profileMutation.isPending || !profile.schoolName.trim()}
                >
                  <Save className="h-4 w-4 mr-2" />
                  {profileMutation.isPending ? "Saving..." : "Save location"}
                </Button>
              ) : null}
            </div>
            {profileMutation.error instanceof Error ? (
              <Alert tone="error">{profileMutation.error.message}</Alert>
            ) : null}
            {profileMutation.isSuccess ? (
              <Alert tone="success" title="Backup location saved">
                New backups will be written to the selected folder.
              </Alert>
            ) : null}
            <Field label="Backup folder path">
              <Input
                value={profile.backupDirectory}
                onChange={(event) => setProfile((current) => ({ ...current, backupDirectory: event.target.value }))}
                disabled={!canManageSettings}
                placeholder="e.g. D:\\SchoolBackups (leave empty for the default backups folder)"
              />
            </Field>
            <Field label="Automatic backup time (IST)">
              <Input
                type="time"
                value={profile.autoBackupTime}
                onChange={(event) => setProfile((current) => ({ ...current, autoBackupTime: event.target.value }))}
                disabled={!canManageSettings}
              />
            </Field>
            <p className="text-[12px] text-slate-500">
              A backup is created automatically once a day at this time (India Standard Time) while the app is running.
            </p>
          </div>

          <p className="mt-4 text-sm text-slate-500">
            Backups are written as .sql files that can be restored from the Restore card.
          </p>
          <Field label="Encryption password (optional)">
            <Input
              type="password"
              value={backupPassphrase}
              onChange={(event) => setBackupPassphrase(event.target.value)}
              disabled={!canManageBackup}
              placeholder="Leave empty for an unencrypted backup"
              autoComplete="new-password"
            />
          </Field>
          <p className="text-[12px] text-slate-500">
            If set, the backup file is encrypted with AES-256. You will need this password to restore it.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <Button
              onClick={() => backupMutation.mutate()}
              disabled={backupMutation.isPending || !canManageBackup || !backupDirConfigured}
            >
              {backupMutation.isPending ? "Creating backup…" : "Create backup"}
            </Button>
            <span
              className="inline-flex cursor-help"
              title="A backup is a full database dump (.sql) containing all school data: students and families, enrollments and class rosters, academic years, fee kinds and structures, charges, payments and concessions, transport routes and assignments, users, roles and permissions, audit logs, and the school profile including this backup location."
            >
              <Info className="h-4 w-4 text-slate-400" />
            </span>
          </div>
          {!canManageBackup ? (
            <p className="mt-2 text-[12px] text-slate-500">You need the Backup manage permission to create backups.</p>
          ) : null}
          {canManageBackup && !backupDirConfigured ? (
            <p className="mt-2 text-[12px] text-slate-500">
              Choose a backup folder above and save the profile before creating a backup.
            </p>
          ) : null}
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

        <CardSection
          title="Restore"
          icon={RotateCcw}
          accent="bg-orange-100 text-orange-700"
          description="Validate a backup file before restoring the database."
        >
          <p className="mt-1 text-[12px] text-slate-500">
            Select a backup file created by this app. Backup files use the <span className="font-medium text-slate-700">.sql</span> extension
            (<span className="font-medium text-slate-700">.dump</span> and <span className="font-medium text-slate-700">.backup</span> files are also accepted).
          </p>
          <div className="mt-3 space-y-3">
            <Field label="Backup file">
              <Input
                value={restoreFile}
                onChange={(event) => setRestoreFile(event.target.value)}
                disabled={!canManageBackup}
                placeholder="e.g. D:\\SchoolBackups\\school_dev_backup_20261113_153000.sql"
              />
            </Field>
            <Field label="Decryption password">
              <Input
                type="password"
                value={restorePassphrase}
                onChange={(event) => setRestorePassphrase(event.target.value)}
                disabled={!canManageBackup}
                placeholder="Required only for encrypted backups"
                autoComplete="off"
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={openFilePicker}
                disabled={!canManageBackup}
              >
                <FolderOpen className="h-4 w-4 mr-2" />
                Browse...
              </Button>
              <Button
                size="sm"
                onClick={handleRestore}
                disabled={restoreMutation.isPending || !restoreFile.trim() || !canManageBackup}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                {restoreMutation.isPending ? "Restoring..." : "Restore"}
              </Button>
            </div>
            {!canManageBackup ? (
              <p className="text-[12px] text-slate-500">You need the Backup manage permission to restore backups.</p>
            ) : null}
            {restoreMutation.error instanceof Error ? (
              <Alert tone="error">{restoreMutation.error.message}</Alert>
            ) : null}
            {restoreMutation.data ? (
              <Alert tone={restoreMutation.data.success ? "success" : "warning"} title={`Restore ${restoreMutation.data.status}`}>
                {restoreMutation.data.message}
                <span className="block mt-1 text-[12px]">{restoreMutation.data.backupFile}</span>
              </Alert>
            ) : null}
          </div>
        </CardSection>

      {(user?.permissions ?? []).includes("USER_MANAGE") || canManageRoles ? (
        <CardSection
          title="Roles & users"
          icon={Shield}
          accent="bg-slate-100 text-slate-700"
          description="Roles define permissions; user accounts log in with a role and password."
          actions={
            <Link to="/settings/access">
              <Button size="sm">
                <Shield className="h-4 w-4 mr-2" /> Manage access
              </Button>
            </Link>
          }
        >
          <div className="flex flex-wrap gap-2">
            {(rolesQuery.data ?? []).map((role) => (
              <Badge key={role.id}>{role.name}</Badge>
            ))}
          </div>
        </CardSection>
      ) : null}

      <CardSection
        title="Audit activity"
        icon={Clock}
        accent="bg-slate-100 text-slate-700"
        description="Review the history of changes made in the app."
        actions={
          <Link to="/settings/audit">
            <Button size="sm">
              <Clock className="h-4 w-4 mr-2" /> View activity
            </Button>
          </Link>
        }
      >
        <p className="text-[13px] text-slate-500">
          See who changed what across the app.
        </p>
      </CardSection>
    </div>

      {folderPickerOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <Card className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden">
            <header className="border-b border-slate-200 px-5 py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {pickerMode === "file" ? "Choose backup file" : "Choose backup folder"}
                  </h2>
                  <p className="mt-0.5 text-[12px] text-slate-500">
                    {pickerMode === "file" ? "Navigate to the folder, then click a backup file." : "Navigate to the folder where backups should be saved."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFolderPickerOpen(false)}
                  aria-label="Close"
                  className="grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5">
                <Folder className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate font-mono text-[12px] text-slate-700">
                  {browseQuery.data?.current || "This computer"}
                </span>
              </div>
            </header>
            <div className="min-h-64 flex-1 overflow-y-auto px-3 py-2">
              {browseQuery.isLoading ? <LoadingState label="Loading..." /> : null}
              {browseQuery.error instanceof Error ? <Alert tone="warning">{browseQuery.error.message}</Alert> : null}
              {browseQuery.data?.parent ? (
                <button
                  type="button"
                  onClick={() => setBrowsePath(browseQuery.data!.parent!)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  <ArrowUp className="h-4 w-4 text-slate-400" />
                  Up to {browseQuery.data.parent}
                </button>
              ) : null}
              {(browseQuery.data?.directories ?? []).map((entry) => (
                <button
                  key={entry.path}
                  type="button"
                  onClick={() => setBrowsePath(entry.path)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-100"
                >
                  <Folder className="h-4 w-4 shrink-0 text-amber-500" />
                  <span className="truncate">{entry.name}</span>
                </button>
              ))}
              {pickerMode === "file"
                ? (browseQuery.data?.files ?? [])
                    .filter((file) => /\.(sql|dump|backup)$/i.test(file.name))
                    .map((entry) => (
                      <button
                        key={entry.path}
                        type="button"
                        onClick={() => handleSelectBackupFile(entry.path)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-100"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="truncate">{entry.name}</span>
                      </button>
                    ))
                : null}
              {browseQuery.data
                && browseQuery.data.directories.length === 0
                && (pickerMode !== "file" || (browseQuery.data.files ?? []).filter((f) => /\.(sql|dump|backup)$/i.test(f.name)).length === 0)
                && !browseQuery.isLoading ? (
                <p className="px-3 py-4 text-center text-[12px] text-slate-500">
                  {pickerMode === "file" ? "No backup files in this folder." : "This folder has no subfolders."}
                </p>
              ) : null}
            </div>
            <footer className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3">
              <span className="text-[12px] text-slate-500">
                {pickerMode === "file" ? "Click a backup file to select it." : " "}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setFolderPickerOpen(false)}>
                  Cancel
                </Button>
                {pickerMode === "directory" ? (
                  <Button
                    size="sm"
                    onClick={handleSelectFolder}
                    disabled={!browseQuery.data?.current}
                  >
                    Select this folder
                  </Button>
                ) : null}
              </div>
            </footer>
          </Card>
        </div>
      ) : null}
    </div>
  )
}



