export function formatCurrency(value: number | string | null | undefined) {
  const amount = typeof value === "string" ? Number(value) : (value ?? 0)
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)
}

/** Whole-rupee variant for summary figures where paise are noise. */
export function formatMoney(value: number | string | null | undefined) {
  const amount = typeof value === "string" ? Number(value) : (value ?? 0)
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0)
}

/** 10-digit numbers grouped 5+5 so they can be read aloud. */
export function formatPhone(value: string | null | undefined) {
  if (!value) return "—"
  const digits = value.replace(/\D/g, "")
  return digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : value
}

/**
 * Read-only views show only the last four digits of an identifier, matching the mask
 * the API applies for roles without STUDENT_SENSITIVE_VIEW. Edit forms bypass this so
 * a valid Aadhaar number is never mistaken for "********1234".
 */
export function maskIdentifier(value: string | null | undefined) {
  if (!value) return "—"
  if (value.includes("*")) return value
  const digits = value.replace(/\D/g, "")
  if (digits.length <= 4) return value
  return "*".repeat(digits.length - 4) + digits.slice(-4)
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—"
  // Date-only values represent a calendar day, not midnight UTC. Parse them
  // locally so users west of UTC do not see the previous day.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date)
}

/** "November 2026" – used for human-readable charge references. */
export function formatMonthYear(value: string | null | undefined) {
  if (!value) return "—"
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(date)
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

/** Raw value for an `<input type="date">`. */
export function formatDateInput(value: string | null | undefined) {
  if (!value) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toISOString().slice(0, 10)
}

export function classLabel(grade?: string | null, section?: string | null) {
  const parts = [grade, section].filter((part) => part && part.trim().length > 0)
  return parts.length ? parts.join(" - ") : "Unassigned"
}

/**
 * Human class name used in headings and links: "Class 6B".
 * Accepts grades stored either as "6" or "Class 6".
 */
export function classTitle(grade?: string | null, section?: string | null) {
  const gradeText = (grade ?? "").trim()
  const sectionText = (section ?? "").trim()
  if (!gradeText && !sectionText) return "Unassigned"

  const base = !gradeText ? sectionText : /^class\b/i.test(gradeText) ? gradeText : `Class ${gradeText}`
  return sectionText ? `${base} ${sectionText}` : base
}

export function asBool(...values: Array<boolean | undefined | null>) {
  return values.find((value) => typeof value === "boolean") ?? false
}

export function formatRoleLabel(value: string | null | undefined) {
  const normalized = value?.trim() ?? ""
  if (!normalized) return "—"

  const key = normalized.toUpperCase()
  const map: Record<string, string> = {
    SUPER_ADMIN: "Admin",
    ADMIN: "Admin",
    TEACHER: "Teacher",
    STUDENT: "Student",
    PARENT: "Parent",
    OFFICE_STAFF: "Office Staff",
  }

  return map[key] ?? normalized.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
}

export function percent(value: number | string | null | undefined) {
  const amount = typeof value === "string" ? Number(value) : (value ?? 0)
  if (!Number.isFinite(amount)) return "0%"
  return `${Math.round(amount * 10) / 10}%`
}

export function todayIso() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}
