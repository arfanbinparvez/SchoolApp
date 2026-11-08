import { useMemo, useState, type ReactNode } from "react"
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { ArrowLeft, Check, Download, Eye, EyeOff, Pencil, Plus, Printer, Search, X } from "lucide-react"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ErrorSummary } from "@/components/ui/error-summary"
import { DateInput, Input, Select, Textarea } from "@/components/ui/input"
import { SidePanel } from "@/components/ui/side-panel"
import {
  admitStudent,
  deactivateClass,
  exportRosterCsv,
  exportRosterXlsx,
  getClassRoster,
  getStudentEnrollments,
  getStudentForEditing,
  listClasses,
  listYears,
  discontinueEnrollment,
  updateEnrollment,
  updateFamily,
  updateStudent,
  type EnrollmentView,
  type RosterRow,
  type StudentDetail,
} from "@/lib/api"
import { asBool, classTitle, formatCurrency, formatDate, formatPhone, maskIdentifier } from "@/lib/format"
import {
  CATEGORIES,
  GENDERS,
  RELIGIONS,
  buildEnrollmentPayload,
  buildFamilyPayload,
  buildStudentPayload,
  draftFromRecord,
  emptyStudentDraft,
  firstErrorField,
  hasHiddenIdentifiers,
  issuesFromError,
  toErrorItems,
  validateStudentDraft,
  type FieldErrors,
  type StudentDraft,
} from "@/lib/student-validation"
import { cn } from "@/lib/utils"

type JoinedRow = {
  roster: RosterRow
  detail?: StudentDetail
  enrollment?: EnrollmentView
}

type EditorCtx = {
  scope: "edit" | "new"
  draft: StudentDraft
  errors: FieldErrors
  onChange: (field: keyof StudentDraft, value: string) => void
  categories: readonly string[]
}

type ColumnDef = {
  key: keyof StudentDraft
  label: string
  required?: boolean
  width: number
  groupStart?: boolean
  render: (row: JoinedRow, revealedAadhaars: Set<number>, setRevealedAadhaars: React.Dispatch<React.SetStateAction<Set<number>>>) => ReactNode
  edit: (ctx: EditorCtx) => ReactNode
}

const ACTIONS_WIDTH = 150
const ROLL_WIDTH = 80
const NAME_WIDTH = 168
const TABLE_MIN_WIDTH = 2908

const tdView = "border-b border-slate-100 px-3 py-2.5"
const tdEdit = "border-b border-slate-100 px-2 py-2"
const groupBorder = "border-l border-slate-200"

function orDash(value: ReactNode) {
  return value === null || value === undefined || value === "" ? "—" : value
}

function EllipsisCell({ value, maxWidth = 196 }: { value?: string | null; maxWidth?: number }) {
  if (!value) return <>—</>
  return (
    <span className="block truncate" style={{ maxWidth }} title={value}>
      {value}
    </span>
  )
}

function AadhaarCell({
  value,
  revealed,
  onToggle,
}: {
  value?: string | null
  revealed: boolean
  onToggle: () => void
}) {
  if (!value) return <>—</>
  const displayValue = revealed ? value : maskIdentifier(value)
  return (
    <div className="flex items-center gap-1.5">
      <span className="tnum whitespace-nowrap">{displayValue}</span>
      <button
        type="button"
        onClick={onToggle}
        aria-label={revealed ? "Hide Aadhaar number" : "Show Aadhaar number"}
        className="text-slate-400 hover:text-slate-600"
        title={revealed ? "Hide" : "Show"}
      >
        {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
    </div>
  )
}

function FieldError({ ctx, field }: { ctx: EditorCtx; field: keyof StudentDraft }) {
  const error = ctx.errors[field]
  if (!error) return null
  return (
    <p id={`${ctx.scope}-${field}-error`} className="mt-1 text-[11px] leading-4 text-rose-700">
      {error}
    </p>
  )
}

function TextEditor({
  ctx,
  field,
  type = "text",
  maxLength,
  placeholder,
  mono,
}: {
  ctx: EditorCtx
  field: keyof StudentDraft
  type?: string
  maxLength?: number
  placeholder?: string
  mono?: boolean
}) {
  const error = ctx.errors[field]
  return (
    <>
      {type === "date" ? (
        <DateInput
          id={`${ctx.scope}-${field}`}
          value={ctx.draft[field]}
          onChange={(value) => ctx.onChange(field, value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${ctx.scope}-${field}-error` : undefined}
          className={cn(
            "h-8 px-2 text-[12px]",
            mono && "tnum",
            error && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
          )}
        />
      ) : (
      <Input
        id={`${ctx.scope}-${field}`}
        type={type}
        value={ctx.draft[field]}
        onChange={(event) => ctx.onChange(field, event.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${ctx.scope}-${field}-error` : undefined}
        className={cn(
          "h-8 px-2 text-[12px]",
          mono && "tnum",
          error && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
        )}
      />
      )}
      <FieldError ctx={ctx} field={field} />
    </>
  )
}

function SelectEditor({
  ctx,
  field,
  options,
  placeholder,
}: {
  ctx: EditorCtx
  field: keyof StudentDraft
  options: Array<{ value: string; label: string }>
  placeholder?: string
}) {
  const error = ctx.errors[field]
  return (
    <>
      <Select
        id={`${ctx.scope}-${field}`}
        value={ctx.draft[field]}
        onChange={(event) => ctx.onChange(field, event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${ctx.scope}-${field}-error` : undefined}
        className={cn("h-8 px-1.5 text-[12px]", error && "border-rose-400")}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      <FieldError ctx={ctx} field={field} />
    </>
  )
}

const columns: ColumnDef[] = [
  {
    key: "admissionNumber",
    label: "Admission no.",
    required: true,
    width: 150,
    render: (row) => <span className="tnum whitespace-nowrap">{orDash(row.detail?.student.admissionNumber)}</span>,
    edit: (ctx) => <TextEditor ctx={ctx} field="admissionNumber" mono maxLength={30} />,
  },
  {
    key: "aadhaarNumber",
    label: "Aadhaar no.",
    required: true,
    width: 150,
    render: (row, revealedAadhaars, setRevealedAadhaars) => (
      <AadhaarCell
        value={row.detail?.student.aadhaarNumber}
        revealed={revealedAadhaars.has(row.roster.studentId)}
        onToggle={() => {
          setRevealedAadhaars((prev: Set<number>) => {
            const next = new Set(prev)
            if (next.has(row.roster.studentId)) {
              next.delete(row.roster.studentId)
            } else {
              next.add(row.roster.studentId)
            }
            return next
          })
        }}
      />
    ),
    edit: (ctx) => <TextEditor ctx={ctx} field="aadhaarNumber" mono maxLength={12} />,
  },
  {
    key: "aadhaarShilaNumber",
    label: "Aadhaar Shila",
    width: 130,
    render: (row) => (
      <span className="tnum whitespace-nowrap">{maskIdentifier(row.detail?.student.aadhaarShilaNumber)}</span>
    ),
    edit: (ctx) => <TextEditor ctx={ctx} field="aadhaarShilaNumber" mono placeholder="Optional" />,
  },
  {
    key: "penNumber",
    label: "PEN",
    required: true,
    width: 126,
    render: (row) => <span className="tnum whitespace-nowrap">{orDash(row.detail?.student.penNumber)}</span>,
    edit: (ctx) => <TextEditor ctx={ctx} field="penNumber" mono maxLength={20} />,
  },
  {
    key: "gender",
    label: "Gender",
    width: 96,
    render: (row) => orDash(row.detail?.student.gender),
    edit: (ctx) => (
      <SelectEditor
        ctx={ctx}
        field="gender"
        options={GENDERS.map((item) => ({ value: item, label: item }))}
      />
    ),
  },
  {
    key: "dateOfBirth",
    label: "Date of birth",
    required: true,
    width: 136,
    render: (row) => (
      <span className="tnum whitespace-nowrap">
        {row.detail?.student.dateOfBirth ? formatDate(row.detail.student.dateOfBirth) : "—"}
      </span>
    ),
    edit: (ctx) => <TextEditor ctx={ctx} field="dateOfBirth" type="date" mono />,
  },
  {
    key: "dateOfAdmission",
    label: "Admitted on",
    required: true,
    width: 136,
    render: (row) => (
      <span className="tnum whitespace-nowrap">
        {row.detail?.student.dateOfAdmission ? formatDate(row.detail.student.dateOfAdmission) : "—"}
      </span>
    ),
    edit: (ctx) => <TextEditor ctx={ctx} field="dateOfAdmission" type="date" mono />,
  },
  {
    key: "religion",
    label: "Religion",
    width: 100,
    render: (row) => orDash(row.detail?.student.religion),
    edit: (ctx) => (
      <SelectEditor
        ctx={ctx}
        field="religion"
        options={RELIGIONS.map((item) => ({ value: item, label: item }))}
      />
    ),
  },
  {
    key: "category",
    label: "Category",
    required: true,
    width: 100,
    render: (row) => orDash(row.detail?.student.category),
    edit: (ctx) => (
      <SelectEditor
        ctx={ctx}
        field="category"
        placeholder="Select"
        options={ctx.categories.map((category) => ({ value: category, label: category }))}
      />
    ),
  },
  {
    key: "fatherName",
    label: "Father",
    required: true,
    width: 156,
    groupStart: true,
    render: (row) => <span className="whitespace-nowrap">{orDash(row.detail?.family.fatherName)}</span>,
    edit: (ctx) => <TextEditor ctx={ctx} field="fatherName" />,
  },
  {
    key: "motherName",
    label: "Mother",
    required: true,
    width: 156,
    render: (row) => <span className="whitespace-nowrap">{orDash(row.detail?.family.motherName)}</span>,
    edit: (ctx) => <TextEditor ctx={ctx} field="motherName" />,
  },
  {
    key: "contactNumber",
    label: "Contact",
    required: true,
    width: 128,
    render: (row) => (
      <span className="tnum whitespace-nowrap">
        {row.detail?.family.contactNumber ? formatPhone(row.detail.family.contactNumber) : "—"}
      </span>
    ),
    edit: (ctx) => <TextEditor ctx={ctx} field="contactNumber" mono maxLength={10} />,
  },
  {
    key: "alternateContactNumber",
    label: "Alternate",
    width: 128,
    render: (row) => (
      <span className="tnum whitespace-nowrap">
        {row.detail?.family.alternateContactNumber ? formatPhone(row.detail.family.alternateContactNumber) : "—"}
      </span>
    ),
    edit: (ctx) => <TextEditor ctx={ctx} field="alternateContactNumber" mono maxLength={10} placeholder="Optional" />,
  },
  {
    key: "address",
    label: "Address",
    required: true,
    width: 220,
    render: (row) => <EllipsisCell value={row.detail?.family.address} />,
    edit: (ctx) => <TextEditor ctx={ctx} field="address" />,
  },
  {
    key: "email",
    label: "Email",
    width: 176,
    render: (row) => <EllipsisCell value={row.detail?.student.email} maxWidth={168} />,
    edit: (ctx) => <TextEditor ctx={ctx} field="email" type="email" placeholder="Optional" />,
  },
  {
    key: "remarks",
    label: "Remarks",
    width: 170,
    render: (row) => <EllipsisCell value={row.detail?.student.remarks} maxWidth={160} />,
    edit: (ctx) => <TextEditor ctx={ctx} field="remarks" placeholder="Optional" />,
  },
  {
    key: "concessionAmount",
    label: "Concession",
    width: 112,
    groupStart: true,
    render: (row) =>
      row.enrollment && row.enrollment.concessionAmount > 0 ? (
        <span className="tnum whitespace-nowrap">{formatCurrency(row.enrollment.concessionAmount)}</span>
      ) : (
        "—"
      ),
    edit: (ctx) => <TextEditor ctx={ctx} field="concessionAmount" type="number" mono />,
  },
  {
    key: "concessionReason",
    label: "Reason",
    width: 150,
    render: (row) => <EllipsisCell value={row.enrollment?.concessionReason} maxWidth={140} />,
    edit: (ctx) => <TextEditor ctx={ctx} field="concessionReason" placeholder="Optional" />,
  },
  {
    key: "concessionFrequency",
    label: "Frequency",
    width: 110,
    render: (row) =>
      row.enrollment?.concessionFrequency ? (
        <span className="tnum whitespace-nowrap text-[12px] text-slate-600">
          {row.enrollment.concessionFrequency.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
        </span>
      ) : (
        "—"
      ),
    edit: (ctx) => (
      <SelectEditor
        ctx={ctx}
        field="concessionFrequency"
        options={[
          { value: "monthly", label: "Monthly" },
          { value: "annually", label: "Annually" },
          { value: "one_time", label: "One time" },
        ]}
        placeholder="Select frequency"
      />
    ),
  },
]

export function ClassDetailPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { id } = useParams()
  const classId = Number(id)

  const [yearId, setYearId] = useState(searchParams.get("yearId") ?? "")
  const [search, setSearch] = useState("")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null)
  const [draft, setDraft] = useState<StudentDraft | null>(null)
  const [rowErrors, setRowErrors] = useState<FieldErrors>({})
  const [rowFormError, setRowFormError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [newDraft, setNewDraft] = useState<StudentDraft | null>(null)
  const [newErrors, setNewErrors] = useState<FieldErrors>({})
  const [newFormError, setNewFormError] = useState<string | null>(null)
  const [revealedAadhaars, setRevealedAadhaars] = useState<Set<number>>(new Set())
  const [deactivateError, setDeactivateError] = useState<string | null>(null)
  const [discontinuePanel, setDiscontinuePanel] = useState<number | null>(null)
  const [discontinueDraft, setDiscontinueDraft] = useState<{
    discontinuationDate: string
    reason: string
    remarks: string
    duesCleared: boolean
  } | null>(null)
  const [discontinueErrors, setDiscontinueErrors] = useState<{ discontinuationDate?: string; reason?: string }>({})
  const [discontinueFormError, setDiscontinueFormError] = useState<string | null>(null)

  const [importError, setImportError] = useState<string | null>(null)

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })

  const years = yearsQuery.data ?? []
  const currentYear = years.find((year) => asBool(year.isCurrent, year.current))
  const selectedYearId = yearId || (currentYear ? String(currentYear.id) : "")
  const classesQuery = useQuery({
    queryKey: ["classes", selectedYearId],
    queryFn: () => listClasses(Number(selectedYearId)),
    enabled: Boolean(selectedYearId),
  })

  const rosterQuery = useQuery({
    queryKey: ["class-roster", classId, selectedYearId],
    queryFn: () => getClassRoster(classId, Number(selectedYearId)),
    enabled: Number.isFinite(classId) && Boolean(selectedYearId),
  })

  const roster = rosterQuery.data ?? []

  const detailQueries = useQueries({
    queries: roster.map((row) => ({
      queryKey: ["student", row.studentId],
      queryFn: () => getStudentForEditing(row.studentId),
      enabled: Number.isFinite(row.studentId),
    })),
  })

  const enrollmentQueries = useQueries({
    queries: roster.map((row) => ({
      queryKey: ["student-enrollments", row.studentId],
      queryFn: () => getStudentEnrollments(row.studentId),
      enabled: Number.isFinite(row.studentId),
    })),
  })

  const rows: JoinedRow[] = roster.map((row, index) => ({
    roster: row,
    detail: detailQueries[index]?.data,
    enrollment: enrollmentQueries[index]?.data?.find((item) => item.id === row.enrollmentId),
  }))

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return rows
    return rows.filter((row) => {
      const name = row.roster.studentName.toLowerCase()
      const admission = row.roster.admissionNumber.toLowerCase()
      const roll = row.roster.rollNumber != null ? String(row.roster.rollNumber) : ""
      return name.includes(term) || admission.includes(term) || roll === term
    })
  }, [rows, search])

  const categories = CATEGORIES
  const classInfo = (classesQuery.data ?? []).find((item) => item.id === classId)
  const title = classInfo ? classTitle(classInfo.grade, classInfo.section) : "Class roster"

  const invalidateRoster = () => {
    void queryClient.invalidateQueries({ queryKey: ["class-roster", classId, selectedYearId] })
    void queryClient.invalidateQueries({ queryKey: ["student"] })
    void queryClient.invalidateQueries({ queryKey: ["students"] })
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] })
  }

  const focusField = (scope: "edit" | "new", field: string) => {
    const element = document.getElementById(`${scope}-${field}`)
    element?.scrollIntoView({ block: "nearest", inline: "center" })
    element?.focus()
  }

  const saveRowMutation = useMutation({
    mutationFn: async ({ row, value }: { row: JoinedRow; value: StudentDraft }) => {
      if (!row.detail) throw new Error("Student details are not loaded yet")
      await updateStudent(row.detail.student.id, buildStudentPayload(value))
      await updateFamily(row.detail.family.id, buildFamilyPayload(value))
      await updateEnrollment(row.roster.enrollmentId, buildEnrollmentPayload(value))
    },
    onSuccess: () => {
      setEditingId(null)
      setDraft(null)
      setRowErrors({})
      setRowFormError(null)
      invalidateRoster()
    },
    onError: (error) => {
      const issues = issuesFromError(error)
      setRowErrors(issues.fields)
      setRowFormError(issues.formError ?? null)
      const field = firstErrorField(issues.fields)
      if (field) focusField("edit", field)
    },
  })

  const addMutation = useMutation({
    mutationFn: (value: StudentDraft) =>
      admitStudent({
        classId,
        academicYearId: Number(selectedYearId),
        concessionAmount: Number(value.concessionAmount || 0),
        concessionReason: value.concessionReason.trim() || undefined,
        concessionFrequency: value.concessionFrequency,
        rollNumber: value.rollNumber ? Number(value.rollNumber) : undefined,
        newStudent: {
          details: buildStudentPayload(value),
          family: buildFamilyPayload(value),
        },
      }),
    onSuccess: () => {
      setAdding(false)
      setNewDraft(null)
      setNewErrors({})
      setNewFormError(null)
      invalidateRoster()
    },
    onError: (error) => {
      const issues = issuesFromError(error)
      setNewErrors(issues.fields)
      setNewFormError(issues.formError ?? null)
      const field = firstErrorField(issues.fields)
      if (field) focusField("new", field)
    },
  })

  const deactivateMutation = useMutation({
    mutationFn: () => deactivateClass(classId),
    onSuccess: () => {
      setDeactivateError(null)
      void queryClient.invalidateQueries({ queryKey: ["classes"] })
      navigate(`/class-roster${selectedYearId ? `?yearId=${selectedYearId}` : ""}`)
    },
    onError: (error) => {
      setDeactivateError(error instanceof Error ? error.message : "Failed to deactivate class.")
    },
  })

  const discontinueMutation = useMutation({
    // Reuse the API signature so the payload can never drift from what the endpoint accepts.
    mutationFn: ({
      enrollmentId,
      payload,
    }: {
      enrollmentId: number
      payload: Parameters<typeof discontinueEnrollment>[1]
    }) => discontinueEnrollment(enrollmentId, payload),
    onSuccess: () => {
      setDiscontinuePanel(null)
      setDiscontinueDraft(null)
      setDiscontinueErrors({})
      setDiscontinueFormError(null)
      void queryClient.invalidateQueries({ queryKey: ["class-roster", classId, selectedYearId] })
      void queryClient.invalidateQueries({ queryKey: ["student"] })
      void queryClient.invalidateQueries({ queryKey: ["students"] })
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error) => {
      setDiscontinueFormError(error instanceof Error ? error.message : "Failed to discontinue enrollment.")
    },
  })

  const exportRosterCsvMutation = useMutation({
    mutationFn: () => exportRosterCsv(classId, Number(yearId)),
    onSuccess: (csvText) => {
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "roster.csv"
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    },
    onError: (error) => {
      setImportError(error instanceof Error ? error.message : "CSV export failed")
    },
  })

  const exportRosterXlsxMutation = useMutation({
    mutationFn: () => exportRosterXlsx(classId, Number(yearId)),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "roster.xlsx"
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    },
    onError: (error) => {
      setImportError(error instanceof Error ? error.message : "Excel export failed")
    },
  })

  const clearRowError = (field: keyof StudentDraft) =>
    setRowErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })

  const clearNewError = (field: keyof StudentDraft) =>
    setNewErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })

  const setDraftField = (field: keyof StudentDraft, value: string) => {
    setDraft((current) => (current ? { ...current, [field]: value } : current))
    clearRowError(field)
    setRowFormError(null)
  }

  const setNewField = (field: keyof StudentDraft, value: string) => {
    setNewDraft((current) => (current ? { ...current, [field]: value } : current))
    clearNewError(field)
    setNewFormError(null)
  }

  const beginEdit = (row: JoinedRow) => {
    if (!row.detail) return
    setAdding(false)
    setNewDraft(null)
    setNewErrors({})
    setNewFormError(null)
    setRowErrors({})
    setRowFormError(null)
    setEditingId(row.roster.studentId)
    setSelectedStudentId(null)
    setDraft(
      draftFromRecord({
        student: row.detail.student,
        family: row.detail.family,
        enrollment: row.enrollment
          ? {
              rollNumber: row.enrollment.rollNumber,
              concessionAmount: row.enrollment.concessionAmount,
              concessionReason: row.enrollment.concessionReason,
              concessionFrequency: row.enrollment.concessionFrequency ?? "monthly",
            }
          : undefined,
      }),
    )
  }

  const cancelEdit = () => {
    setEditingId(null)
    setDraft(null)
    setRowErrors({})
    setRowFormError(null)
  }

  const openDiscontinue = (row: JoinedRow) => {
    setDiscontinuePanel(row.roster.enrollmentId)
    setDiscontinueDraft({ discontinuationDate: "", reason: "", remarks: "", duesCleared: false })
    setDiscontinueErrors({})
    setDiscontinueFormError(null)
    setSelectedStudentId(null)
  }

  const selectedRow = rows.find((row) => row.roster.studentId === selectedStudentId)
  const selectedIsActive = selectedRow && (selectedRow.enrollment?.status ?? selectedRow.roster.status)?.toLowerCase() === "active"

  const startAdding = () => {
    cancelEdit()
    setNewDraft({ ...emptyStudentDraft })
    setNewErrors({})
    setNewFormError(null)
    setAdding(true)
    requestAnimationFrame(() => {
      const input = document.getElementById("new-admissionNumber")
      input?.scrollIntoView({ block: "nearest", inline: "center" })
      input?.focus()
    })
  }

  const saveRow = (row: JoinedRow) => {
    if (!draft) return
    const errors = validateStudentDraft(draft, "update")
    if (Object.keys(errors).length > 0) {
      setRowErrors(errors)
      setRowFormError(null)
      const field = firstErrorField(errors)
      if (field) focusField("edit", field)
      return
    }
    setRowErrors({})
    setRowFormError(null)
    saveRowMutation.mutate({ row, value: draft })
  }

  const saveNew = () => {
    if (!newDraft) return
    const errors = validateStudentDraft(newDraft, "create")
    if (Object.keys(errors).length > 0) {
      setNewErrors(errors)
      setNewFormError(null)
      const field = firstErrorField(errors)
      if (field) focusField("new", field)
      return
    }
    setNewErrors({})
    setNewFormError(null)
    addMutation.mutate(newDraft)
  }

  const editCtx: EditorCtx | null =
    draft && editingId !== null
      ? { scope: "edit", draft, errors: rowErrors, onChange: setDraftField, categories }
      : null

  const newCtx: EditorCtx | null = newDraft
    ? { scope: "new", draft: newDraft, errors: newErrors, onChange: setNewField, categories }
    : null

  const activeErrorItems = toErrorItems(editingId !== null ? rowErrors : newErrors)
  const activeFormError = editingId !== null ? rowFormError : newFormError
  const isSaving = saveRowMutation.isPending || addMutation.isPending
  // A masked Aadhaar cannot be resubmitted: the record needs a user with sensitive access.
  const editBlocked = Boolean(draft && editingId !== null && hasHiddenIdentifiers(draft))

  if (!Number.isFinite(classId)) {
    return <EmptyState title="Class not found">Open a class from the classes list.</EmptyState>
  }

  if (classesQuery.isLoading || yearsQuery.isLoading || rosterQuery.isLoading) {
    return <LoadingState label="Loading class roster..." />
  }

  if (classesQuery.error instanceof Error) return <Alert tone="error">{classesQuery.error.message}</Alert>
  if (yearsQuery.error instanceof Error) return <Alert tone="error">{yearsQuery.error.message}</Alert>
  if (rosterQuery.error instanceof Error) return <Alert tone="error">{rosterQuery.error.message}</Alert>
  if (importError) return <Alert tone="error">{importError}</Alert>

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to={`/class-roster${selectedYearId ? `?yearId=${selectedYearId}` : ""}`}
            aria-label="Back to classes"
            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 shadow-xs hover:text-slate-900"
          >
            <ArrowLeft aria-hidden className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.01em] text-slate-900">{title}</h1>
            <p className="text-[12px] leading-4 text-slate-500">Class roster</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-32">
            <Select
              aria-label="Academic year"
              value={selectedYearId}
              onChange={(event) => {
                setYearId(event.target.value)
                setSearchParams(event.target.value ? { yearId: event.target.value } : {})
                cancelEdit()
                setSelectedStudentId(null)
              }}
              className="h-9"
            >
              {years.length === 0 ? <option value="">No years</option> : null}
              {years.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                </option>
              ))}
            </Select>
          </div>
          <Button onClick={startAdding} disabled={adding || !selectedYearId}>
            <Plus aria-hidden className="h-4 w-4" />
            Add student
          </Button>
          <Button
            size="sm"
            onClick={() => exportRosterCsvMutation.mutate()}
            disabled={exportRosterCsvMutation.isPending || !selectedYearId}
          >
            {exportRosterCsvMutation.isPending ? "Exporting CSV…" : <><Download className="h-3.5 w-3.5" /> CSV</>}
          </Button>
          <Button
            size="sm"
            onClick={() => exportRosterXlsxMutation.mutate()}
            disabled={exportRosterXlsxMutation.isPending || !selectedYearId}
          >
            {exportRosterXlsxMutation.isPending ? "Exporting XLSX…" : <><Download className="h-3.5 w-3.5" /> Excel</>}
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate(`/classes/new${selectedYearId ? `?yearId=${selectedYearId}` : ""}`)}
            disabled={!selectedYearId}
          >
            <Plus aria-hidden className="h-4 w-4" />
            Create New Class
          </Button>
          {classInfo ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (!window.confirm(`Deactivate class "${title}"? Students must be moved to another class first.`)) return
                setDeactivateError(null)
                deactivateMutation.mutate()
              }}
              disabled={deactivateMutation.isPending}
            >
              {deactivateMutation.isPending ? "Deactivating..." : "Deactivate class"}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
            <Select
              aria-label="Class"
              value={String(classId)}
              onChange={(event) => {
                cancelEdit()
                setSelectedStudentId(null)
                navigate(`/classes/${event.target.value}${selectedYearId ? `?yearId=${selectedYearId}` : ""}`)
              }}
              className="h-9"
            >
              {(classesQuery.data ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {classTitle(item.grade, item.section)}
                </option>
              ))}
            </Select>
          </div>
          <div className="relative w-64">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find in roster"
              aria-label="Find in roster"
              className="h-9 pl-8"
            />
          </div>
        </div>
        <p className="tnum text-[12px] text-slate-500">
          {visibleRows.length} {visibleRows.length === 1 ? "student" : "students"}
          {search.trim() ? ` matched of ${rows.length}` : ""}
        </p>
      </div>

      {selectedRow ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-teal-200 bg-teal-50/60 px-3 py-2">
          <span className="mr-1 text-[13px] font-medium text-slate-700">Selected: {selectedRow.roster.studentName}</span>
          <Button size="sm" variant="outline" onClick={() => beginEdit(selectedRow)} disabled={!selectedRow.detail || adding || editingId !== null}>
            <Pencil aria-hidden className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button size="sm" variant="destructive" onClick={() => openDiscontinue(selectedRow)} disabled={!selectedIsActive || discontinueMutation.isPending || editingId !== null}>
            Discontinue
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedStudentId(null)}>Clear</Button>
        </div>
      ) : null}

      <ErrorSummary
        title={editingId !== null ? "Changes not saved" : "Student not saved"}
        errors={activeErrorItems}
        onSelect={(field) => focusField(editingId !== null ? "edit" : "new", field)}
        className="mt-3"
      />

      {activeFormError ? (
        <div className="mt-3">
          <Alert tone="error">{activeFormError}</Alert>
        </div>
      ) : null}

      {deactivateError ? (
        <div className="mt-3">
          <Alert tone="error">{deactivateError}</Alert>
        </div>
      ) : null}

      {editBlocked ? (
        <div className="mt-3">
          <Alert tone="warning" title="Aadhaar number is hidden for your role">
            This record carries a masked Aadhaar number, so the student details cannot be resubmitted. Ask an
            administrator for Aadhaar access to edit it.
          </Alert>
        </div>
      ) : null}

      {rows.length === 0 && !adding ? (
        <div className="mt-3">
          <EmptyState
            title="No students in this class"
            action={
              <Button variant="outline" size="sm" onClick={startAdding} disabled={!selectedYearId}>
                <Plus aria-hidden className="h-3.5 w-3.5" />
                Add student
              </Button>
            }
          >
            Add the first student to {title} for this academic year.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="scrollbar-slim max-h-[calc(100vh-17rem)] overflow-auto">
            <table
              className="w-full table-fixed border-separate border-spacing-0 text-left text-[13px]"
              style={{ minWidth: TABLE_MIN_WIDTH }}
            >
              <thead>
                <tr>
                  <th
                    scope="col"
                    style={{ width: ACTIONS_WIDTH }}
                    className="sticky left-0 top-0 z-40 border-r border-b border-slate-200 bg-slate-50 px-2 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500"
                  >
                    Actions
                  </th>
                  <th
                    scope="col"
                    style={{ left: ACTIONS_WIDTH, width: ROLL_WIDTH }}
                    className="sticky top-0 z-40 border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500"
                  >
                    Roll
                  </th>
                  <th
                    scope="col"
                    style={{ left: ACTIONS_WIDTH + ROLL_WIDTH, width: NAME_WIDTH }}
                    className="sticky top-0 z-40 border-r border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 shadow-[6px_0_8px_-6px_rgba(15,23,42,0.12)]"
                  >
                    Name
                  </th>
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      style={{ width: column.width }}
                      className={cn(
                        "sticky top-0 z-30 whitespace-nowrap border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500",
                        column.groupStart && groupBorder,
                      )}
                    >
                      {column.label}
                      {column.required ? (
                        <span aria-hidden className="ml-0.5 text-rose-500">
                          *
                        </span>
                      ) : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const isEditing = editingId === row.roster.studentId && Boolean(editCtx)
                  return (
                    <tr
                      key={row.roster.enrollmentId}
                      className={cn("group", isEditing && "bg-rose-50/40 align-top")}
                    >
                      <td
                        style={{ width: ACTIONS_WIDTH }}
                        className={cn(
                          "sticky left-0 z-20 border-r border-b px-2 py-2",
                          isEditing
                            ? "border-rose-200 bg-rose-50"
                            : "border-slate-100 bg-white group-hover:bg-slate-50",
                        )}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              className="px-1.5"
                              onClick={() => saveRow(row)}
                              disabled={isSaving || editBlocked}
                              title={editBlocked ? "Aadhaar number is hidden for your role" : undefined}
                            >
                              <Check aria-hidden className="h-3 w-3" />
                              {saveRowMutation.isPending ? "Saving" : "Save"}
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-8 w-7"
                              onClick={cancelEdit}
                              aria-label="Cancel editing"
                            >
                              <X aria-hidden className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <label className="flex items-center gap-2 text-[12px] font-medium text-slate-600">
                            <input
                              type="checkbox"
                              aria-label={`Select ${row.roster.studentName}`}
                              checked={selectedStudentId === row.roster.studentId}
                              disabled={editingId !== null || adding}
                              onChange={(event) => setSelectedStudentId(event.target.checked ? row.roster.studentId : null)}
                              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                            />
                            Select
                          </label>
                        )}
                      </td>

                      <td
                        style={{ left: ACTIONS_WIDTH, width: ROLL_WIDTH }}
                        className={cn(
                          "sticky z-20 border-b px-2 py-2",
                          isEditing
                            ? "tnum border-rose-200 bg-rose-50"
                            : "tnum border-slate-100 bg-white px-3 py-2.5 text-slate-700 group-hover:bg-slate-50",
                        )}
                      >
                        {isEditing && editCtx ? (
                          <TextEditor ctx={editCtx} field="rollNumber" type="number" mono />
                        ) : (
                          orDash(row.roster.rollNumber)
                        )}
                      </td>

                      <td
                        style={{ left: ACTIONS_WIDTH + ROLL_WIDTH, width: NAME_WIDTH }}
                        className={cn(
                          "sticky z-20 border-r border-b shadow-[6px_0_8px_-6px_rgba(15,23,42,0.12)]",
                          isEditing
                            ? "border-rose-200 bg-rose-50 px-2 py-2"
                            : "border-slate-100 bg-white px-3 py-2.5 font-medium text-slate-900 group-hover:bg-slate-50",
                        )}
                      >
                        {isEditing && editCtx ? (
                          <TextEditor ctx={editCtx} field="name" />
                        ) : (
                          <Link
                            to={`/students/${row.roster.studentId}`}
                            className="block truncate text-slate-900 hover:text-teal-800 hover:underline"
                            title={row.roster.studentName}
                          >
                            {row.roster.studentName}
                          </Link>
                        )}
                      </td>

                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(
                            isEditing ? tdEdit : tdView,
                            !isEditing && "group-hover:bg-slate-50",
                            column.groupStart && groupBorder,
                          )}
                        >
                          {isEditing && editCtx ? column.edit(editCtx) : column.render(row, revealedAadhaars, setRevealedAadhaars)}
                        </td>
                      ))}
                    </tr>
                  )
                })}

                {adding && newCtx ? (
                  <tr className="bg-teal-50/50 align-top">
                    <td
                      style={{ width: ACTIONS_WIDTH }}
                      className="sticky left-0 z-20 border-r border-t-2 border-b border-teal-200 bg-teal-50 px-2 py-2"
                    >
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          className="px-1.5"
                          onClick={saveNew}
                          disabled={isSaving}
                        >
                          <Check aria-hidden className="h-3 w-3" />
                          {addMutation.isPending ? "Saving" : "Save student"}
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-8 w-7"
                          onClick={() => {
                            setAdding(false)
                            setNewDraft(null)
                            setNewErrors({})
                            setNewFormError(null)
                          }}
                          aria-label="Cancel new student"
                        >
                          <X aria-hidden className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                    <td
                      style={{ left: ACTIONS_WIDTH, width: ROLL_WIDTH }}
                      className="sticky z-20 border-t-2 border-b border-teal-200 bg-teal-50 px-2 py-2"
                    >
                      <TextEditor ctx={newCtx} field="rollNumber" type="number" mono />
                    </td>
                    <td
                      style={{ left: ACTIONS_WIDTH + ROLL_WIDTH, width: NAME_WIDTH }}
                      className="sticky z-20 border-r border-t-2 border-b border-teal-200 bg-teal-50 px-2 py-2 shadow-[6px_0_8px_-6px_rgba(15,23,42,0.12)]"
                    >
                      <TextEditor ctx={newCtx} field="name" placeholder="Full name" />
                    </td>
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cn(
                          "border-t-2 border-b border-teal-200 px-2 py-2",
                          column.groupStart && groupBorder,
                        )}
                      >
                        {column.edit(newCtx)}
                      </td>
                    ))}
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-2">
            <p className="flex items-center gap-2.5 text-[12px]">
              <span className="tnum text-slate-500">
                Rows 1–{visibleRows.length} of {rows.length}
              </span>
              {adding ? (
                <>
                  <span aria-hidden className="h-3 w-px bg-slate-200" />
                  <span className="text-slate-500">New student row not saved</span>
                </>
              ) : null}
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-teal-800 hover:underline"
            >
              <Printer aria-hidden className="h-3.5 w-3.5" />
              Print roster
            </button>
          </div>
        </div>
      )}

      <SidePanel
        open={discontinuePanel != null}
        title="Discontinue student enrollment"
        subtitle="Set the discontinuation date and reason. This marks the enrollment as DISCONTINUED."
        onClose={() => {
          setDiscontinuePanel(null)
          setDiscontinueDraft(null)
          setDiscontinueErrors({})
          setDiscontinueFormError(null)
        }}
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDiscontinuePanel(null)
                setDiscontinueDraft(null)
                setDiscontinueErrors({})
                setDiscontinueFormError(null)
              }}
              disabled={discontinueMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (!discontinuePanel || !discontinueDraft) return
                const next: { discontinuationDate?: string; reason?: string } = {}
                if (!discontinueDraft.discontinuationDate) next.discontinuationDate = "Discontinuation date is required"
                if (!discontinueDraft.reason.trim()) next.reason = "Reason is required"
                setDiscontinueErrors(next)
                if (Object.keys(next).length) return
                setDiscontinueFormError(null)
                discontinueMutation.mutate({
                  enrollmentId: discontinuePanel,
                  payload: {
                    discontinuationDate: discontinueDraft.discontinuationDate,
                    reason: discontinueDraft.reason.trim(),
                    remarks: discontinueDraft.remarks.trim() || undefined,
                    duesCleared: discontinueDraft.duesCleared,
                  },
                })
              }}
              disabled={discontinueMutation.isPending}
            >
              {discontinueMutation.isPending ? "Discontinuing..." : "Discontinue"}
            </Button>
          </div>
        }
      >
        {discontinueFormError ? (
          <div className="mb-3">
            <Alert tone="error">{discontinueFormError}</Alert>
          </div>
        ) : null}

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!discontinuePanel || !discontinueDraft) return
            const next: { discontinuationDate?: string; reason?: string } = {}
            if (!discontinueDraft.discontinuationDate) next.discontinuationDate = "Discontinuation date is required"
            if (!discontinueDraft.reason.trim()) next.reason = "Reason is required"
            setDiscontinueErrors(next)
            if (Object.keys(next).length) return
            setDiscontinueFormError(null)
            discontinueMutation.mutate({
              enrollmentId: discontinuePanel,
              payload: {
                discontinuationDate: discontinueDraft.discontinuationDate,
                reason: discontinueDraft.reason.trim(),
                remarks: discontinueDraft.remarks.trim() || undefined,
                duesCleared: discontinueDraft.duesCleared,
              },
            })
          }}
        >
          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Discontinuation date
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <DateInput
              id="discontinue-discontinuationDate"
              value={discontinueDraft?.discontinuationDate ?? ""}
              onChange={(value) =>
                setDiscontinueDraft((prev) => (prev ? { ...prev, discontinuationDate: value } : null))
              }
              error={discontinueErrors.discontinuationDate ? discontinueErrors.discontinuationDate : undefined}
              required
            />
            {discontinueErrors.discontinuationDate ? (
              <p className="mt-1 text-[12px] text-rose-600">{discontinueErrors.discontinuationDate}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Reason
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <Textarea
              id="discontinue-reason"
              value={discontinueDraft?.reason ?? ""}
              onChange={(event) =>
                setDiscontinueDraft((prev) => (prev ? { ...prev, reason: event.target.value } : null))
              }
              error={discontinueErrors.reason ? discontinueErrors.reason : undefined}
              required
              rows={3}
            />
            {discontinueErrors.reason ? (
              <p className="mt-1 text-[12px] text-rose-600">{discontinueErrors.reason}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">Remarks</label>
            <Textarea
              id="discontinue-remarks"
              value={discontinueDraft?.remarks ?? ""}
              onChange={(event) =>
                setDiscontinueDraft((prev) => (prev ? { ...prev, remarks: event.target.value } : null))
              }
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
              <input
                type="checkbox"
                checked={discontinueDraft?.duesCleared ?? false}
                onChange={(event) =>
                  setDiscontinueDraft((prev) =>
                    prev ? { ...prev, duesCleared: event.target.checked } : null
                  )
                }
                required
              />
              Dues cleared at exit
            </label>
            <p className="mt-1 text-[11px] text-slate-500">
              If unchecked, pending dues will be fetched from student fee data.
            </p>
          </div>
        </form>
      </SidePanel>
    </div>
  )
}
