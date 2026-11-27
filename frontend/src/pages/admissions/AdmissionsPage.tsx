import { useEffect, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ErrorSummary, type ErrorItem } from "@/components/ui/error-summary"
import { DateInput, Field, Input, Select, Textarea, invalidFieldClass } from "@/components/ui/input"
import { HelpCircle } from "lucide-react"
import { admitStudent, getNextRollNumber, getSiblingCandidates, listClasses, listYears, searchStudents } from "@/lib/api"
import { asBool, classLabel, todayIso } from "@/lib/format"
import {
  CATEGORIES,
  RELIGIONS,
  STUDENT_FIELD_LABELS,
  issuesFromError,
  validateStudentDraft,
  type FieldErrors,
  type StudentDraft,
} from "@/lib/student-validation"

const emptyStudent = {
  admissionNumber: "",
  name: "",
  aadhaarNumber: "",
  aadhaarShilaNumber: "",
  penNumber: "",
  gender: "Male",
  dateOfBirth: "",
  category: "",
  religion: "Hindu",
  email: "",
  dateOfAdmission: todayIso(),
  remarks: "",
  fatherName: "",
  motherName: "",
  address: "",
  contactNumber: "",
  alternateContactNumber: "",
}

/** Fields owned by this form that are not part of the shared student draft. */
const PLACEMENT_LABELS: Record<string, string> = {
  movementAdmissionNumber: "Admission number",
  movementType: "Movement type",
  existingFamilyId: "Family",
  classId: "Class",
  yearId: "Academic year",
}

const FIELD_LABELS: Record<string, string> = { ...STUDENT_FIELD_LABELS, ...PLACEMENT_LABELS }
const ERROR_ORDER = [...Object.keys(STUDENT_FIELD_LABELS), ...Object.keys(PLACEMENT_LABELS)]

type AdmissionsPageProps = {
  defaultMode?: "new" | "movement"
  variant?: "admission" | "movement"
}

export function AdmissionsPage({ defaultMode = "new", variant = "admission" }: AdmissionsPageProps) {
  const [mode, setMode] = useState<"new" | "movement">(defaultMode)
  const [student, setStudent] = useState(emptyStudent)
  const [movementAdmissionNumber, setMovementAdmissionNumber] = useState("")
  const [movementStudentName, setMovementStudentName] = useState("")
  const [movementCurrentClass, setMovementCurrentClass] = useState("")
  const [movementType, setMovementType] = useState("")
  const [movementNote, setMovementNote] = useState("")
  const [search, setSearch] = useState("")
  const [classId, setClassId] = useState("")
  const [yearId, setYearId] = useState("")
  const [rollNumber, setRollNumber] = useState("")
  const [concessionAmount, setConcessionAmount] = useState("0")
  const [concessionReason, setConcessionReason] = useState("")
  const [concessionFrequency, setConcessionFrequency] = useState("monthly")
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [familyMode, setFamilyMode] = useState<"new" | "existing">("new")
  const [existingFamilyId, setExistingFamilyId] = useState("")
  const [showFamilyHelp, setShowFamilyHelp] = useState(false)

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const defaultYear = (yearsQuery.data ?? []).find((year) => asBool(year.isCurrent, year.current))
  const selectedYearId = yearId || (defaultYear ? String(defaultYear.id) : "")
  const classesQuery = useQuery({
    queryKey: ["classes", selectedYearId],
    queryFn: () => listClasses(Number(selectedYearId)),
    enabled: Boolean(selectedYearId),
  })
  const searchQuery = useQuery({
    queryKey: ["students-search-admission", search],
    queryFn: () => searchStudents({ q: search, limit: 8 }),
    enabled: mode === "movement" && search.trim().length > 1,
  })
  const familyCandidatesQuery = useQuery({
    queryKey: ["family-candidates", student.fatherName, student.motherName],
    queryFn: () =>
      getSiblingCandidates({
        fatherName: student.fatherName,
        motherName: student.motherName,
        address: student.address,
        contactNumber: student.contactNumber,
        alternateContactNumber: student.alternateContactNumber || undefined,
      }),
    enabled:
      mode === "new" &&
      student.fatherName.trim().length > 0 &&
      student.motherName.trim().length > 0,
  })

  useEffect(() => {
    if (!yearId && defaultYear) setYearId(String(defaultYear.id))
  }, [yearId, defaultYear])

  useEffect(() => {
    if (!classId || !selectedYearId) {
      setRollNumber("")
      return
    }
    let cancelled = false
    getNextRollNumber(Number(classId), Number(selectedYearId))
      .then((next) => {
        if (!cancelled) setRollNumber(String(next))
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [classId, selectedYearId])

  const draft: StudentDraft = { rollNumber, concessionAmount, concessionReason, concessionFrequency, ...student }

  /** The same draft rules the roster uses, so both entry points reject the same values. */
  const validate = (): FieldErrors => {
    const next: FieldErrors = mode === "movement" ? {} : validateStudentDraft(draft, "create", familyMode === "existing")
    if (mode === "movement" && !movementAdmissionNumber.trim()) next.movementAdmissionNumber = "Select a student"
    if (mode === "movement" && !movementType) next.movementType = "Select a movement type"
    if (mode === "new" && familyMode === "existing" && !existingFamilyId.trim()) next.existingFamilyId = "Select a family"
    if (!classId) next.classId = "Select a class"
    if (!yearId) next.yearId = "Select an academic year"
    return next
  }

  const focusField = (field: string) => {
    const input = document.getElementById(`admission-${field}`)
    if (!input) return
    input.scrollIntoView({ block: "center", inline: "nearest" })
    input.focus()
  }

  const reportErrors = (next: FieldErrors) => {
    setErrors(next)
    const first = ERROR_ORDER.find((field) => next[field])
    if (first) focusField(first)
  }

  const mutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        classId: Number(classId),
        academicYearId: Number(yearId),
        concessionAmount: Number(concessionAmount),
        concessionReason: concessionReason || undefined,
        concessionFrequency: concessionFrequency || undefined,
      }
      if (rollNumber) payload.rollNumber = Number(rollNumber)

      if (mode === "movement") {
        payload.movementAdmissionNumber = movementAdmissionNumber
        payload.movementType = movementType
        payload.movementNote = movementNote
      } else {
        const newStudent: Record<string, unknown> = {
          details: {
            admissionNumber: student.admissionNumber,
            name: student.name,
            aadhaarNumber: student.aadhaarNumber,
            aadhaarShilaNumber: student.aadhaarShilaNumber || undefined,
            penNumber: student.penNumber,
            gender: student.gender,
            dateOfBirth: student.dateOfBirth,
            category: student.category,
            religion: student.religion,
            email: student.email || undefined,
            dateOfAdmission: student.dateOfAdmission,
            remarks: student.remarks || undefined,
          },
        }

        if (familyMode === "existing") {
          newStudent.existingFamilyId = Number(existingFamilyId)
        } else {
          newStudent.family = {
            fatherName: student.fatherName,
            motherName: student.motherName,
            address: student.address,
            contactNumber: student.contactNumber,
            alternateContactNumber: student.alternateContactNumber || undefined,
          }
        }

        payload.newStudent = newStudent
      }

      return admitStudent(payload)
    },
    onSuccess: () => {
      setErrors({})
      setFormError(null)
    },
    onError: (error) => {
      const issues = issuesFromError(error)
      setFormError(issues.formError ?? null)
      reportErrors(issues.fields)
    },
  })

  const clearError = (field: string) =>
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })

  const setField = (key: keyof typeof emptyStudent, value: string) => {
    setStudent((previous) => ({ ...previous, [key]: value }))
    clearError(key)
    setFormError(null)
  }

  const setPlacement = (field: "classId" | "yearId" | "movementAdmissionNumber" | "existingFamilyId", value: string) => {
    if (field === "classId") setClassId(value)
    else if (field === "yearId") {
      setYearId(value)
      setClassId("")
    }
    else if (field === "movementAdmissionNumber") setMovementAdmissionNumber(value)
    else if (field === "existingFamilyId") setExistingFamilyId(value)
    clearError(field)
    setFormError(null)
  }

  const errorProps = (field: string) =>
    errors[field]
      ? { "aria-invalid": true as const, className: invalidFieldClass }
      : {}

  const summary: ErrorItem[] = ERROR_ORDER.filter((field) => errors[field]).map((field) => ({
    field,
    label: FIELD_LABELS[field],
    message: errors[field],
  }))

  return (
    <div>
      <PageHeader
        eyebrow={variant === "movement" ? "Internal movement" : "Admissions"}
        title={variant === "movement" ? "Internal movement" : "Admit a student"}
        description={
          variant === "movement"
            ? "Move an existing student to another class or section. Their personal and family details stay unchanged."
            : "Create a new student record, or move an existing student to another class/section (internal movement)."
        }
      />

      {variant === "admission" && (
        <Card className="mb-5">
          <div className="flex gap-2">
            <Button
              type="button"
              variant={mode === "new" ? "default" : "outline"}
            onClick={() => {
              setMode("new")
              setMovementAdmissionNumber("")
              setMovementStudentName("")
              setMovementCurrentClass("")
              setMovementType("")
              setMovementNote("")
              setErrors({})
              setFormError(null)
            }}
            >
              New student
            </Button>
          </div>
        </Card>
      )}

      <form
        className="space-y-5"
        // Native validation would block submit before the field-level errors can be reported.
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          const next = validate()
          if (Object.keys(next).length > 0) {
            setFormError(null)
            reportErrors(next)
            return
          }
          setErrors({})
          setFormError(null)
          mutation.mutate()
        }}
      >
        <ErrorSummary title="Admission not saved" errors={summary} onSelect={focusField} />
        {formError ? <Alert tone="error">{formError}</Alert> : null}

        {mode === "movement" ? (
          <Card>
            <Alert tone="info">
              <strong>Mid-month move:</strong> When a student is moved to a new class in the middle of a month, the new class&apos;s fee structure is applied starting the <strong>next month</strong>. The current month continues to be charged at the previous class&rsquo;s rate.
            </Alert>
            <Field label="Find student" htmlFor="admission-search">
              <Input
                id="admission-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or admission number"
              />
            </Field>
            <div className="mt-3 space-y-2">
              {(searchQuery.data ?? []).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPlacement("movementAdmissionNumber", item.admissionNumber)
                    setMovementStudentName(item.name)
                    setMovementCurrentClass(item.className ?? "")
                    setSearch("")
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${
                    movementAdmissionNumber === item.admissionNumber ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white"
                  }`}
                >
                  {item.name} · {item.admissionNumber}
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <Field label="Admission number" error={errors.movementAdmissionNumber} htmlFor="admission-movementAdmissionNumber">
                <Input
                  id="admission-movementAdmissionNumber"
                  value={movementAdmissionNumber}
                  onChange={(event) => setPlacement("movementAdmissionNumber", event.target.value)}
                  required
                  {...errorProps("movementAdmissionNumber")}
                />
              </Field>
              <Field label="Student name" error={errors.movementAdmissionNumber} htmlFor="admission-movementStudentName">
                <Input
                  id="admission-movementStudentName"
                  value={movementStudentName}
                  readOnly
                  {...errorProps("movementAdmissionNumber")}
                />
              </Field>
              <Field label="Current class" error={errors.movementAdmissionNumber} htmlFor="admission-movementCurrentClass">
                <Input
                  id="admission-movementCurrentClass"
                  value={movementCurrentClass}
                  readOnly
                  {...errorProps("movementAdmissionNumber")}
                />
              </Field>
              <Field label="Movement type" error={errors.movementType} htmlFor="admission-movementType">
                <Select
                  id="admission-movementType"
                  value={movementType}
                  onChange={(event) => setMovementType(event.target.value)}
                  required
                  {...errorProps("movementType")}
                >
                  <option value="">Select movement type</option>
                  <option value="upgrade">Upgrade</option>
                  <option value="downgrade">Downgrade</option>
                  <option value="repeater">Repeater</option>
                  <option value="section-change">Section change</option>
                </Select>
              </Field>
              <Field label="Note" error={errors.movementNote} htmlFor="admission-movementNote" className="md:col-span-2">
                <Textarea
                  id="admission-movementNote"
                  value={movementNote}
                  onChange={(event) => setMovementNote(event.target.value)}
                  rows={2}
                  {...errorProps("movementNote")}
                />
              </Field>
            </div>
          </Card>
        ) : (
          <>
            <Card>
              <h2 className="text-lg font-semibold">Student details</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <Field label="Admission number" required error={errors.admissionNumber} htmlFor="admission-admissionNumber">
                  <Input
                    id="admission-admissionNumber"
                    value={student.admissionNumber}
                    onChange={(event) => setField("admissionNumber", event.target.value)}
                    required
                    {...errorProps("admissionNumber")}
                  />
                </Field>
                <Field label="Full name" required error={errors.name} htmlFor="admission-name">
                  <Input
                    id="admission-name"
                    value={student.name}
                    onChange={(event) => setField("name", event.target.value)}
                    required
                    {...errorProps("name")}
                  />
                </Field>
                <Field
                  label="Aadhaar number"
                  hint="12 digits"
                  required
                  error={errors.aadhaarNumber}
                  htmlFor="admission-aadhaarNumber"
                >
                  <Input
                    id="admission-aadhaarNumber"
                    value={student.aadhaarNumber}
                    onChange={(event) => setField("aadhaarNumber", event.target.value)}
                    required
                    maxLength={12}
                    {...errorProps("aadhaarNumber")}
                  />
                </Field>
                <Field label="PEN number" required error={errors.penNumber} htmlFor="admission-penNumber">
                  <Input
                    id="admission-penNumber"
                    value={student.penNumber}
                    onChange={(event) => setField("penNumber", event.target.value)}
                    required
                    {...errorProps("penNumber")}
                  />
                </Field>
                <Field label="Gender" error={errors.gender} htmlFor="admission-gender">
                  <Select
                    id="admission-gender"
                    value={student.gender}
                    onChange={(event) => setField("gender", event.target.value)}
                    {...errorProps("gender")}
                  >
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </Select>
                </Field>
                <Field label="Date of birth" required error={errors.dateOfBirth} htmlFor="admission-dateOfBirth">
                  <DateInput
                    id="admission-dateOfBirth"
                    value={student.dateOfBirth}
                    onChange={(value) => setField("dateOfBirth", value)}
                    required
                    {...errorProps("dateOfBirth")}
                  />
                </Field>
                <Field label="Category" required error={errors.category} htmlFor="admission-category">
                  <Select
                    id="admission-category"
                    value={student.category}
                    onChange={(event) => setField("category", event.target.value)}
                    required
                    {...errorProps("category")}
                  >
                    <option value="">Select category</option>
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Religion" error={errors.religion} htmlFor="admission-religion">
                  <Select
                    id="admission-religion"
                    value={student.religion}
                    onChange={(event) => setField("religion", event.target.value)}
                    {...errorProps("religion")}
                  >
                    {RELIGIONS.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Email" error={errors.email} htmlFor="admission-email">
                  <Input
                    id="admission-email"
                    type="email"
                    value={student.email}
                    onChange={(event) => setField("email", event.target.value)}
                    {...errorProps("email")}
                  />
                </Field>
                <Field label="Date of admission" required error={errors.dateOfAdmission} htmlFor="admission-dateOfAdmission">
                  <DateInput
                    id="admission-dateOfAdmission"
                    value={student.dateOfAdmission}
                    onChange={(value) => setField("dateOfAdmission", value)}
                    required
                    {...errorProps("dateOfAdmission")}
                  />
                </Field>
                <div className="md:col-span-2">
                  <Field label="Remarks" htmlFor="admission-remarks">
                    <Textarea
                      id="admission-remarks"
                      value={student.remarks}
                      onChange={(event) => setField("remarks", event.target.value)}
                      {...errorProps("remarks")}
                    />
                  </Field>
                </div>
              </div>
            </Card>
            <Card>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">Family</h2>
                <button
                  type="button"
                  onClick={() => setShowFamilyHelp((prev) => !prev)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-500 hover:bg-slate-50 hover:text-slate-900 focus:outline-none"
                  aria-label="Family help"
                >
                  <HelpCircle size={14} />
                </button>
              </div>
              {showFamilyHelp && (
                <div className="mt-3 rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">
                  <p className="mb-1 font-semibold text-yellow-800">Contact number and address are not editable once a sibling family is chosen.</p>
                  <p className="text-yellow-800">
                    To modify any family details, edit the family details of the already existing student instead.
                  </p>
                </div>
              )}

              {familyCandidatesQuery.data && familyCandidatesQuery.data.length > 0 && !existingFamilyId ? (
                <div className="mt-4 rounded-lg bg-yellow-50 p-3">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-yellow-800">
                    Possible existing families found
                  </p>
                  <p className="mt-1 text-[11px] text-yellow-700">
                    If this student has siblings already enrolled, select their family to link the records.
                  </p>
                  <div className="mt-3 space-y-2">
                    {familyCandidatesQuery.data.map((candidate) => (
                      <button
                        key={candidate.family.id}
                        type="button"
                        onClick={() => {
                          setFamilyMode("existing")
                          setPlacement("existingFamilyId", String(candidate.family.id))
                          setField("contactNumber", candidate.family.contactNumber)
                          setField("alternateContactNumber", candidate.family.alternateContactNumber || "")
                          setField("address", candidate.family.address)
                        }}
                        className="w-full rounded-lg border border-yellow-200 bg-white px-3 py-2 text-left text-sm hover:border-yellow-300 hover:bg-yellow-50"
                      >
                        <div className="font-medium text-slate-900">
                          {candidate.family.fatherName} & {candidate.family.motherName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          {candidate.students.map((s) => s.name).join(", ")} ({candidate.students.length} sibling
                          {candidate.students.length !== 1 ? "s" : ""})
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <Field label="Father's name" required error={errors.fatherName} htmlFor="admission-fatherName">
                  <Input
                    id="admission-fatherName"
                    value={student.fatherName}
                    onChange={(event) => {
                      setField("fatherName", event.target.value)
                      if (existingFamilyId) setExistingFamilyId("")
                    }}
                    required
                    {...errorProps("fatherName")}
                  />
                </Field>
                <Field label="Mother's name" required error={errors.motherName} htmlFor="admission-motherName">
                  <Input
                    id="admission-motherName"
                    value={student.motherName}
                    onChange={(event) => {
                      setField("motherName", event.target.value)
                      if (existingFamilyId) setExistingFamilyId("")
                    }}
                    required
                    {...errorProps("motherName")}
                  />
                </Field>
                <Field
                  label="Contact number"
                  hint="10 digits"
                  required
                  error={errors.contactNumber}
                  htmlFor="admission-contactNumber"
                >
                  <Input
                    id="admission-contactNumber"
                    value={student.contactNumber}
                    onChange={(event) => setField("contactNumber", event.target.value)}
                    required
                    maxLength={10}
                    readOnly={!!existingFamilyId}
                    {...errorProps("contactNumber")}
                  />
                </Field>
                <Field
                  label="Alternate contact"
                  error={errors.alternateContactNumber}
                  htmlFor="admission-alternateContactNumber"
                >
                  <Input
                    id="admission-alternateContactNumber"
                    value={student.alternateContactNumber}
                    onChange={(event) => setField("alternateContactNumber", event.target.value)}
                    maxLength={10}
                    readOnly={!!existingFamilyId}
                    {...errorProps("alternateContactNumber")}
                  />
                </Field>
                <div className="md:col-span-2">
                  <Field label="Address" required error={errors.address} htmlFor="admission-address">
                    <Textarea
                      id="admission-address"
                      value={student.address}
                      onChange={(event) => setField("address", event.target.value)}
                      required
                      readOnly={!!existingFamilyId}
                      {...errorProps("address")}
                    />
                  </Field>
                </div>
              </div>
            </Card>
          </>
        )}

        <Card>
          <h2 className="text-lg font-semibold">Class placement</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Field label="Class" required error={errors.classId} htmlFor="admission-classId">
              <Select
                id="admission-classId"
                value={classId}
                onChange={(event) => setPlacement("classId", event.target.value)}
                required
                {...errorProps("classId")}
              >
                <option value="">Select class</option>
                {(classesQuery.data ?? []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {classLabel(item.grade, item.section)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Academic year" required error={errors.yearId} htmlFor="admission-yearId">
              <Select
                id="admission-yearId"
                value={yearId}
                onChange={(event) => setPlacement("yearId", event.target.value)}
                required
                {...errorProps("yearId")}
              >
                <option value="">Select year</option>
                {(yearsQuery.data ?? []).map((year) => (
                  <option key={year.id} value={year.id}>
                    {year.name}
                    {asBool(year.isCurrent, year.current) ? " (current)" : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Roll number" error={errors.rollNumber} htmlFor="admission-rollNumber">
              <Input
                id="admission-rollNumber"
                type="number"
                min={1}
                value={rollNumber}
                onChange={(event) => {
                  setRollNumber(event.target.value)
                  clearError("rollNumber")
                }}
                {...errorProps("rollNumber")}
              />
            </Field>
            <Field label="Concession amount" error={errors.concessionAmount} htmlFor="admission-concessionAmount">
                <Input
                  id="admission-concessionAmount"
                  type="number"
                  min={0}
                  step="0.01"
                  value={concessionAmount}
                  onChange={(event) => {
                    setConcessionAmount(event.target.value)
                    clearError("concessionAmount")
                  }}
                  className="appearance-none"
                  {...errorProps("concessionAmount")}
                />
            </Field>
            {Number(concessionAmount) > 0 ? (
              <>
                <div className="md:col-span-2">
                  <Field label="Concession frequency" htmlFor="admission-concessionFrequency">
                    <Select
                      id="admission-concessionFrequency"
                      value={concessionFrequency}
                      onChange={(event) => {
                        setConcessionFrequency(event.target.value)
                        clearError("concessionFrequency")
                      }}
                    >
                      <option value="monthly">Monthly</option>
                      <option value="annually">Annually</option>
                      <option value="one_time">One time</option>
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="Concession reason" htmlFor="admission-concessionReason">
                    <Input
                      id="admission-concessionReason"
                      value={concessionReason}
                      onChange={(event) => {
                        setConcessionReason(event.target.value)
                        clearError("concessionReason")
                      }}
                    />
                  </Field>
                </div>
              </>
            ) : null}
          </div>
        </Card>

        {mutation.data ? (
          <Alert tone="success" title="Admission complete">
            Student #{mutation.data.studentId} enrolled in {classLabel(mutation.data.enrollment.grade, mutation.data.enrollment.section)}.{" "}
            <Link className="font-medium underline" to={`/students/${mutation.data.studentId}`}>
              View student
            </Link>
          </Alert>
        ) : null}

        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Submitting..." : "Admit student"}
        </Button>
      </form>
    </div>
  )
}
