import { useEffect, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ErrorSummary, type ErrorItem } from "@/components/ui/error-summary"
import { DateInput, Field, Input, Select, Textarea, invalidFieldClass } from "@/components/ui/input"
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
  movementStudentId: "Student",
  existingFamilyId: "Family",
  classId: "Class",
  yearId: "Academic year",
}

const FIELD_LABELS: Record<string, string> = { ...STUDENT_FIELD_LABELS, ...PLACEMENT_LABELS }
const ERROR_ORDER = [...Object.keys(STUDENT_FIELD_LABELS), ...Object.keys(PLACEMENT_LABELS)]

export function AdmissionsPage() {
  const [mode, setMode] = useState<"new" | "movement">("new")
  const [student, setStudent] = useState(emptyStudent)
  const [movementStudentId, setMovementStudentId] = useState("")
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
    queryKey: ["family-candidates", student.fatherName, student.motherName, student.contactNumber, student.address],
    queryFn: () =>
      getSiblingCandidates({
        fatherName: student.fatherName,
        motherName: student.motherName,
        contactNumber: student.contactNumber,
        address: student.address,
        alternateContactNumber: student.alternateContactNumber || undefined,
      }),
    enabled:
      mode === "new" &&
      familyMode === "new" &&
      student.fatherName.trim().length > 0 &&
      student.motherName.trim().length > 0 &&
      student.contactNumber.trim().length > 0 &&
      student.address.trim().length > 0,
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
    if (mode === "movement" && !movementStudentId.trim()) next.movementStudentId = "Select a student"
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
        concessionFrequency: "monthly",
      }
      if (rollNumber) payload.rollNumber = Number(rollNumber)

      if (mode === "movement") {
        payload.movementStudentId = Number(movementStudentId)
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

  const setPlacement = (field: "classId" | "yearId" | "movementStudentId" | "existingFamilyId", value: string) => {
    if (field === "classId") setClassId(value)
    else if (field === "yearId") {
      setYearId(value)
      setClassId("")
    }
    else if (field === "movementStudentId") setMovementStudentId(value)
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
        eyebrow="Admissions"
        title="Admit a student"
        description="Create a new student record, or move an existing student to another class/section (internal movement)."
      />

      <Card className="mb-5">
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === "new" ? "default" : "outline"}
            onClick={() => {
              setMode("new")
              setErrors({})
              setFormError(null)
            }}
          >
            New student
          </Button>
          <Button
            type="button"
            variant={mode === "movement" ? "default" : "outline"}
            onClick={() => {
              setMode("movement")
              setErrors({})
              setFormError(null)
            }}
          >
            Internal movement
          </Button>
        </div>
      </Card>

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
            <p className="text-[12px] text-slate-600 mb-3">
              Internal movement: move an existing student to another class or section. Their personal and family details stay unchanged.
            </p>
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
                  onClick={() => setPlacement("movementStudentId", String(item.id))}
                  className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${
                    movementStudentId === String(item.id) ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white"
                  }`}
                >
                  {item.name} · {item.admissionNumber}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <Field label="Student ID" error={errors.movementStudentId} htmlFor="admission-movementStudentId">
                <Input
                  id="admission-movementStudentId"
                  value={movementStudentId}
                  onChange={(event) => setPlacement("movementStudentId", event.target.value)}
                  required
                  {...errorProps("movementStudentId")}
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
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Family</h2>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={familyMode === "new" ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setFamilyMode("new")
                      setExistingFamilyId("")
                      setErrors((current) => {
                        const next = { ...current }
                        delete next.existingFamilyId
                        return next
                      })
                    }}
                  >
                    New family
                  </Button>
                  <Button
                    type="button"
                    variant={familyMode === "existing" ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setFamilyMode("existing")
                      setErrors((current) => {
                        const next = { ...current }
                        delete next.existingFamilyId
                        return next
                      })
                    }}
                  >
                    Existing family
                  </Button>
                </div>
              </div>

              {familyMode === "new" && familyCandidatesQuery.data && familyCandidatesQuery.data.length > 0 && !existingFamilyId ? (
                <div className="mt-4 rounded-lg bg-amber-50 p-3">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-amber-800">
                    Possible existing families found
                  </p>
                  <p className="mt-1 text-[11px] text-amber-700">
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
                        }}
                        className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-left text-sm hover:border-amber-300 hover:bg-amber-50"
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

              {familyMode === "existing" ? (
                <div className="mt-4">
                  <Field label="Family ID" error={errors.existingFamilyId} htmlFor="admission-existingFamilyId">
                    <Input
                      id="admission-existingFamilyId"
                      value={existingFamilyId}
                      onChange={(event) => setPlacement("existingFamilyId", event.target.value)}
                      required
                      {...errorProps("existingFamilyId")}
                    />
                  </Field>
                </div>
              ) : null}

              {familyMode === "new" ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <Field label="Father's name" required error={errors.fatherName} htmlFor="admission-fatherName">
                  <Input
                    id="admission-fatherName"
                    value={student.fatherName}
                    onChange={(event) => setField("fatherName", event.target.value)}
                    required
                    {...errorProps("fatherName")}
                  />
                </Field>
                  <Field label="Mother's name" required error={errors.motherName} htmlFor="admission-motherName">
                    <Input
                      id="admission-motherName"
                      value={student.motherName}
                      onChange={(event) => setField("motherName", event.target.value)}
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
                        {...errorProps("address")}
                      />
                    </Field>
                  </div>
                </div>
              ) : null}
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
            <Field label="Concession amount" required error={errors.concessionAmount} htmlFor="admission-concessionAmount">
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
                required
                {...errorProps("concessionAmount")}
              />
            </Field>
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
