import { ApiError } from "@/lib/api"
import { todayIso } from "@/lib/format"

export const GENDERS = ["Male", "Female", "Other"] as const
export const RELIGIONS = ["Hindu", "Muslim", "Christian", "Sikh", "Buddhist", "Jain", "Other"] as const
export const CATEGORIES = ["General", "SC", "ST", "OBC", "Other"] as const

export type Category = (typeof CATEGORIES)[number]

export function isValidCategory(value: string): boolean {
  return CATEGORIES.includes(value as Category)
}

/** One editable row of the roster: student details, family details and the enrollment. */
export type StudentDraft = {
  rollNumber: string
  admissionNumber: string
  name: string
  aadhaarNumber: string
  aadhaarShilaNumber: string
  penNumber: string
  gender: string
  dateOfBirth: string
  dateOfAdmission: string
  religion: string
  category: string
  fatherName: string
  motherName: string
  contactNumber: string
  alternateContactNumber: string
  address: string
  email: string
  remarks: string
  concessionAmount: string
  concessionReason: string
  concessionFrequency: string
}

export type FieldErrors = Record<string, string>

/** Column labels, in table order, used by the error summaries. */
export const STUDENT_FIELD_LABELS: Record<keyof StudentDraft, string> = {
  rollNumber: "Roll",
  admissionNumber: "Admission no.",
  name: "Name",
  aadhaarNumber: "Aadhaar no.",
  aadhaarShilaNumber: "Aadhaar Shila",
  penNumber: "PEN",
  gender: "Gender",
  dateOfBirth: "Date of birth",
  dateOfAdmission: "Admitted on",
  religion: "Religion",
  category: "Category",
  fatherName: "Father",
  motherName: "Mother",
  contactNumber: "Contact",
  alternateContactNumber: "Alternate",
  address: "Address",
  email: "Email",
  remarks: "Remarks",
  concessionAmount: "Concession",
  concessionReason: "Reason",
  concessionFrequency: "Concession type",
}

const FIELD_ORDER = Object.keys(STUDENT_FIELD_LABELS) as Array<keyof StudentDraft>

export const emptyStudentDraft: StudentDraft = {
  rollNumber: "",
  admissionNumber: "",
  name: "",
  aadhaarNumber: "",
  aadhaarShilaNumber: "",
  penNumber: "",
  gender: "Male",
  dateOfBirth: "",
  dateOfAdmission: todayIso(),
  religion: "Hindu",
  category: "",
  fatherName: "",
  motherName: "",
  contactNumber: "",
  alternateContactNumber: "",
  address: "",
  email: "",
  remarks: "",
  concessionAmount: "0",
  concessionReason: "",
  concessionFrequency: "monthly",
}

export function digitsOnly(value: string) {
  return value.replace(/\D/g, "")
}

/** Aadhaar values come back as "********1234" for roles without sensitive access. */
export function isMaskedValue(value: string) {
  return value.includes("*")
}

/** True while the record still holds masked identifiers, so identity fields cannot be resubmitted. */
export function hasHiddenIdentifiers(draft: StudentDraft) {
  return isMaskedValue(draft.aadhaarNumber) || isMaskedValue(draft.aadhaarShilaNumber)
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return !Number.isNaN(new Date(`${value}T00:00:00`).getTime())
}

/** Rules mirroring StudentInput: identity, school data and dates. */
export function validateStudentFields(draft: StudentDraft): FieldErrors {
  const errors: FieldErrors = {}
  const today = todayIso()
  const required = (field: keyof StudentDraft, message = "Required") => {
    if (!draft[field].trim()) errors[field] = message
  }

  required("admissionNumber")
  if (draft.admissionNumber.trim().length > 30) errors.admissionNumber = "Max 30 characters"

  required("name")
  if (draft.name.trim().length > 100) errors.name = "Max 100 characters"

  // Masked values are unknown to this role, so they cannot be judged as invalid.
  const aadhaar = digitsOnly(draft.aadhaarNumber)
  if (!isMaskedValue(draft.aadhaarNumber)) {
    if (!aadhaar) errors.aadhaarNumber = "Required"
    else if (aadhaar.length !== 12) errors.aadhaarNumber = "Must be 12 digits"
  }

  const shila = digitsOnly(draft.aadhaarShilaNumber)
  if (!isMaskedValue(draft.aadhaarShilaNumber)) {
    if (draft.aadhaarShilaNumber.trim() && shila !== draft.aadhaarShilaNumber.trim())
      errors.aadhaarShilaNumber = "Digits only"
    else if (shila.length > 30) errors.aadhaarShilaNumber = "Max 30 digits"
  }

  required("penNumber")
  if (draft.penNumber.trim().length > 20) errors.penNumber = "Max 20 characters"

  if (!GENDERS.includes(draft.gender as (typeof GENDERS)[number])) errors.gender = "Select a gender"

  if (!draft.dateOfBirth) errors.dateOfBirth = "Required"
  else if (!isIsoDate(draft.dateOfBirth)) errors.dateOfBirth = "Use yyyy-mm-dd"
  else if (draft.dateOfBirth >= today) errors.dateOfBirth = "Must be before today"

  if (!draft.dateOfAdmission) errors.dateOfAdmission = "Required"
  else if (!isIsoDate(draft.dateOfAdmission)) errors.dateOfAdmission = "Use yyyy-mm-dd"
  else if (draft.dateOfAdmission > today) errors.dateOfAdmission = "Cannot be in the future"
  // The admission date is the one that is wrong when it precedes the birth date.
  else if (isIsoDate(draft.dateOfBirth) && draft.dateOfAdmission <= draft.dateOfBirth)
    errors.dateOfAdmission = "Must be after date of birth"

  if (!RELIGIONS.includes(draft.religion as (typeof RELIGIONS)[number])) errors.religion = "Select a religion"

  if (!isValidCategory(draft.category)) errors.category = "Select a category"

  const email = draft.email.trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Not a valid email"

  return errors
}

/** Rules mirroring FamilyInput. */
export function validateFamilyFields(draft: StudentDraft): FieldErrors {
  const errors: FieldErrors = {}
  const required = (field: keyof StudentDraft, message = "Required") => {
    if (!draft[field].trim()) errors[field] = message
  }

  required("fatherName")
  if (draft.fatherName.trim().length > 100) errors.fatherName = "Max 100 characters"
  required("motherName")
  if (draft.motherName.trim().length > 100) errors.motherName = "Max 100 characters"
  required("address")

  const contact = digitsOnly(draft.contactNumber)
  if (!contact) errors.contactNumber = "Required"
  else if (contact.length !== 10) errors.contactNumber = "Must be 10 digits"

  const alternate = digitsOnly(draft.alternateContactNumber)
  if (alternate && alternate.length !== 10) errors.alternateContactNumber = "Must be 10 digits"

  return errors
}

/** Rules mirroring EnrollmentUpdate / the enrollment part of AdmissionRequest. */
export function validateEnrollmentFields(draft: StudentDraft, mode: "create" | "update"): FieldErrors {
  const errors: FieldErrors = {}
  const roll = Number(draft.rollNumber)

  if (mode === "update") {
    if (!draft.rollNumber.trim() || !Number.isInteger(roll) || roll <= 0) errors.rollNumber = "Required"
  } else if (draft.rollNumber.trim() && (!Number.isInteger(roll) || roll <= 0)) {
    errors.rollNumber = "Must be 1 or more"
  }

  const concession = Number(draft.concessionAmount || 0)
  if (!Number.isFinite(concession) || concession < 0) errors.concessionAmount = "Must be 0 or more"

  const frequency = draft.concessionFrequency
  if (frequency && !["monthly", "annually", "one_time"].includes(frequency)) {
    errors.concessionFrequency = "Must be monthly, annually, or one time"
  }

  return errors
}

/** Full row validation used when saving a roster row or admitting a student. */
export function validateStudentDraft(draft: StudentDraft, mode: "create" | "update", skipFamily = false): FieldErrors {
  return {
    ...validateStudentFields(draft),
    ...(skipFamily ? {} : validateFamilyFields(draft)),
    ...validateEnrollmentFields(draft, mode),
  }
}

export function buildStudentPayload(draft: StudentDraft) {
  return {
    admissionNumber: draft.admissionNumber.trim(),
    name: draft.name.trim(),
    aadhaarNumber: digitsOnly(draft.aadhaarNumber),
    aadhaarShilaNumber: digitsOnly(draft.aadhaarShilaNumber) || undefined,
    penNumber: draft.penNumber.trim(),
    gender: draft.gender,
    dateOfBirth: draft.dateOfBirth,
    category: draft.category,
    religion: draft.religion,
    email: draft.email.trim() || undefined,
    dateOfAdmission: draft.dateOfAdmission,
    remarks: draft.remarks.trim() || undefined,
  }
}

export function buildFamilyPayload(draft: StudentDraft) {
  return {
    fatherName: draft.fatherName.trim(),
    motherName: draft.motherName.trim(),
    address: draft.address.trim(),
    contactNumber: digitsOnly(draft.contactNumber),
    alternateContactNumber: digitsOnly(draft.alternateContactNumber) || undefined,
  }
}

export function buildEnrollmentPayload(draft: StudentDraft) {
  return {
    rollNumber: Number(draft.rollNumber || 0),
    concessionAmount: Number(draft.concessionAmount || 0),
    concessionReason: draft.concessionReason.trim() || undefined,
    concessionFrequency: draft.concessionFrequency || undefined,
  }
}

export function draftFromRecord(input: {
  student: {
    admissionNumber: string
    name: string
    aadhaarNumber: string
    aadhaarShilaNumber: string | null
    penNumber: string
    gender: string
    dateOfBirth: string
    category: string
    religion: string
    email: string | null
    dateOfAdmission: string
    remarks: string | null
  }
  family: {
    fatherName: string
    motherName: string
    address: string
    contactNumber: string
    alternateContactNumber: string | null
  }
  enrollment?: {
    rollNumber: number | null
    concessionAmount: number
    concessionReason: string | null
    concessionFrequency: string | null
  }
}): StudentDraft {
  const { student, family, enrollment } = input
  return {
    rollNumber: enrollment?.rollNumber != null ? String(enrollment.rollNumber) : "",
    admissionNumber: student.admissionNumber,
    name: student.name,
    aadhaarNumber: student.aadhaarNumber,
    aadhaarShilaNumber: student.aadhaarShilaNumber ?? "",
    penNumber: student.penNumber,
    gender: student.gender,
    dateOfBirth: student.dateOfBirth,
    dateOfAdmission: student.dateOfAdmission,
    religion: student.religion,
    category: student.category,
    fatherName: family.fatherName,
    motherName: family.motherName,
    contactNumber: family.contactNumber,
    alternateContactNumber: family.alternateContactNumber ?? "",
    address: family.address,
    email: student.email ?? "",
    remarks: student.remarks ?? "",
    concessionAmount: String(enrollment?.concessionAmount ?? 0),
    concessionReason: enrollment?.concessionReason ?? "",
    concessionFrequency: enrollment?.concessionFrequency ?? "monthly",
  }
}

/**
 * Postgres rejects a duplicate without telling us which column: the 409 body carries
 * only the constraint name in parentheses. The live schema is generated from the JPA
 * entities, so the names are student_admission_no_key / student_udise_pen_no_key /
 * student_aadhaar_no_key - not the column names used in the db/*.sql scripts.
 * Order matters: aadhaar_shila must be tested before the plain Aadhaar pattern.
 */
const FIELD_CONSTRAINTS: Array<[RegExp, keyof StudentDraft, string]> = [
  [/aadhaar_shila/i, "aadhaarShilaNumber", "Already in use"],
  [/aadhaar_no|aadhaar_number/i, "aadhaarNumber", "Already in use"],
  [/(?:udise_)?pen_no|pen_number/i, "penNumber", "Already in use"],
  [/admission_no|admission_number/i, "admissionNumber", "Already in use"],
  // The roll column is 52px wide, so its inline message stays short.
  [/roll_no|roll_number/i, "rollNumber", "In use"],
]

/** Duplicate rolls are rejected by the service with a readable message and no field map. */
const MESSAGE_CONFLICTS: Array<[RegExp, keyof StudentDraft, string]> = [
  [/roll number (?:already exists|is taken|already used)/i, "rollNumber", "In use"],
]

function matchField(rawKey: string): keyof StudentDraft | null {
  const last = rawKey.split(".").pop() ?? rawKey
  const normalized = last.replace(/[^a-z]/gi, "").toLowerCase()
  return FIELD_ORDER.find((field) => field.toLowerCase() === normalized) ?? null
}

export type SaveIssues = { fields: FieldErrors; formError?: string }

export function issuesFromError(error: unknown): SaveIssues {
  if (!(error instanceof ApiError)) {
    return { fields: {}, formError: error instanceof Error ? error.message : "Could not save this row" }
  }

  const fields: FieldErrors = {}
  const unmatched: string[] = []
  for (const [key, message] of Object.entries(error.fields ?? {})) {
    const field = matchField(key)
    if (field) fields[field] = message
    else unmatched.push(message)
  }
  if (Object.keys(fields).length > 0) return { fields }

  for (const [pattern, field, message] of MESSAGE_CONFLICTS) {
    if (pattern.test(error.message)) return { fields: { [field]: message } }
  }

  const constraint = /\(([^)]+)\)/.exec(error.message)?.[1] ?? ""
  const mapped = FIELD_CONSTRAINTS.find(([pattern]) => pattern.test(constraint))
  if (mapped) return { fields: { [mapped[1]]: mapped[2] } }

  if (error.status === 409) {
    // Constraint not recognised (for example a duplicate enrollment for the year).
    const readable = error.message.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s{2,}/g, " ").trim()
    return { fields: {}, formError: `${readable}.` }
  }

  // The server rejected fields this form does not own; surface its wording instead of "highlighted fields".
  if (unmatched.length > 0) return { fields: {}, formError: unmatched[0] }

  return { fields: {}, formError: error.message }
}

/** Ordered error items for a summary banner. */
export function toErrorItems(fields: FieldErrors) {
  return FIELD_ORDER.filter((field) => fields[field]).map((field) => ({
    field,
    label: STUDENT_FIELD_LABELS[field],
    message: fields[field],
  }))
}

export function firstErrorField(fields: FieldErrors): string | null {
  return FIELD_ORDER.find((field) => fields[field]) ?? null
}
