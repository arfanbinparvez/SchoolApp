export type AuthUser = {
  id: number
  username: string
  fullName: string
  roleName: string
  permissions: string[]
}

export type SetupStatus = {
  setupRequired: boolean
}

export type SetupResponse = {
  userId: number
  username: string
  recoveryKey: string
}

export type DashboardSummary = {
  totalStudents: number
  activeStudents: number
  totalFamilies: number
  totalClasses: number
  totalAcademicYears: number
  totalUsers: number
  totalRoutes: number
  totalFeeKinds: number
}

export type FinanceDashboardSummary = {
  activeEnrollments: number
  totalCharges: number
  totalPayments: number
  totalConcessions: number
  outstandingDues: number
  collectionRate: number
  previousBalanceOutstanding: number
}

export type FinanceDashboardBreakdown = {
  metric: string
  label: string
  total: number
  items: Array<{
    enrollmentId: number
    studentName: string
    admissionNumber: string
    grade: string
    section: string | null
    academicYearName: string
    status: string
    amount: number
  }>
}

export type StudentListItem = {
  id: number
  admissionNumber: string
  name: string
  className: string | null
  fatherName: string | null
  contactNumber: string | null
  hasSiblings: boolean
}

export type StudentDetail = {
  student: {
    id: number
    familyId: number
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
    id: number
    fatherName: string
    motherName: string
    address: string
    contactNumber: string
    alternateContactNumber: string | null
    createdAt: string
  }
  siblings: Array<{ id: number; admissionNumber: string; name: string }>
  hasSiblings: boolean
}

export type SiblingCandidate = {
  family: {
    id: number
    fatherName: string
    motherName: string
    address: string
    contactNumber: string
    alternateContactNumber: string | null
    createdAt: string
  }
  students: Array<{ id: number; admissionNumber: string; name: string }>
}

export type SchoolClass = {
  id: number
  grade: string
  section: string | null
  sortOrder: number
  isActive?: boolean
  active?: boolean
  studentCount?: number
}

export type AcademicYear = {
  id: number
  name: string
  startDate: string
  endDate: string
  isCurrent?: boolean
  current?: boolean
}

export type TransportRoute = { id: number; name: string; isActive: boolean }
export type RouteFare = { id: number; routeId: number; routeName: string; academicYearId: number; academicYearName: string; feeKindId: number | null; feeKindName: string | null; monthlyFare: number | string }
export type RouteAssignment = { id: number; enrollmentId: number; routeId: number; startDate: string; endDate: string | null }
export type RouteStudent = { studentId: number; studentName: string; className: string; fatherName: string; contact: string; address: string }
export type RouteFareHistory = { id: number; routeFareId: number; oldAmount: number | string; newAmount: number | string; effectiveDate: string; changedBy: number; changedByName: string; remarks: string; createdAt: string }

export type EnrollmentView = {
  id: number
  studentId: number
  studentName: string
  admissionNumber: string
  classId: number
  grade: string
  section: string | null
  academicYearId: number
  academicYear: string
  rollNumber: number | null
  concessionAmount: number
  concessionReason: string | null
  concessionFrequency: string | null
  status: string
}

export type DiscontinuationResponse = {
  id: number
  enrollmentId: number
  discontinuationDate: string
  reason: string
  remarks: string | null
  outstandingDuesAtExit: number | string
  duesStatus: string
  resolvedOn: string | null
  duesCleared: boolean
  duesAmount: number | string
  createdAt: string
}

export type RosterRow = {
  enrollmentId: number
  studentId: number
  studentName: string
  admissionNumber: string
  rollNumber: number | null
  status: string
  gender?: string
  dateOfBirth?: string
  category?: string
  religion?: string
  email?: string | null
  dateOfAdmission?: string
  remarks?: string | null
  fatherName?: string
  motherName?: string
  address?: string
  contactNumber?: string
  alternateContactNumber?: string | null
  concessionAmount?: number
  concessionReason?: string | null
  concessionFrequency?: string | null
}

export type AdmissionResult = {
  studentId: number
  newStudentCreated: boolean
  enrollment: EnrollmentView
}

export type PromotionPreview = {
  sourceAcademicYearId: number
  sourceAcademicYear: string
  destinationAcademicYearId: number
  destinationAcademicYear: string
  graduationDate: string | null
  totalSourceStudents: number
  toPromote: number
  toGraduate: number
  excluded: number
  manualAssignmentRequired: number
  alreadyEnrolled: number
  feeStructuresCopied: number
  readyToConfirm: boolean
  students: Array<{
    sourceEnrollmentId: number
    studentId: number
    studentName: string
    admissionNumber: string
    sourceClassId: number
    sourceGrade: string
    sourceSection: string | null
    previousRollNumber: number | null
    destinationClassId: number | null
    destinationGrade: string | null
    destinationSection: string | null
    decision: string
    message: string
  }>
}

export type FeeKind = {
  id: number
  name: string
  frequency: string
  description: string | null
  isCompulsory?: boolean
  compulsory?: boolean
  isActive?: boolean
  active?: boolean
}

export type FeeKindUsage = {
  appliedMonths: string[]
  appliedClasses: string[]
}

export type FeeStructure = {
  id: number
  classId: number
  grade: string
  section: string | null
  academicYearId: number
  academicYearName: string
  feeKindId: number
  feeKindName: string
  amount: number
}

export type FeeStructureHistory = {
  id: number
  feeStructureId: number
  oldAmount: number
  newAmount: number
  effectiveDate: string
  changedBy: number
  changedByName: string
  remarks: string
  createdAt: string
}

export type FeeApplyResult = {
  academicYearId: number
  feeKindId: number
  amount: number
  createdCount: number
  skippedCount: number
  skippedClassIds: number[]
}

export type FinanceStatement = {
  enrollment: {
    id: number
    studentId: number
    studentName: string
    admissionNumber: string
    academicYearId: number
    academicYearName: string
    classId: number
    grade: string
    section: string | null
    concessionAmount: number
    concessionFrequency: string | null
    status: string
  }
  asOfDate: string
  charges: Array<{
    id: number
    enrollmentId: number
    feeKindId: number
    feeKindName: string
    feeStructureId: number | null
    chargeReference: string
    amount: number
    chargeDate: string
    remarks: string | null
  }>
  payments: Array<{
    id: number
    enrollmentId: number
    feeKindId: number
    feeKindName: string
    amount: number
    paidOn: string
    createdAt: string
    receiptNumber: string | null
    paymentMode: string
    remarks: string | null
    concessionAmount: number
    concessionReason: string | null
  }>
  dues: {
    enrollmentId: number
    asOfDate: string
    totalCharges: number
    totalPayments: number
    concessionAmount: number
    outstandingDues: number
    advanceCredit: number
    feeKinds: Array<{
      feeKindId: number
      feeKindName: string
      totalCharges: number
      totalPayments: number
      concessionAmount: number
      balance: number
    }>
  }
  previousBalance?: {
    amount: number
    paid: number
    remaining: number
  }
}

export type ReportSummary = {
  group: string
  title: string
  description: string
  totalStudents: number
  activeEnrollments: number
  totalFamilies: number
  totalClasses: number
  totalAcademicYears: number
  totalUsers: number
  totalRoutes: number
  totalFeeKinds: number
}

export type Role = {
  id: number
  name: string
}

export type Permission = {
  id: number
  code: string
  description: string
}

export type RoleDetail = Role & {
  permissions: Permission[]
}

export type AuditEntry = {
  id: number
  occurredAt: string
  userId: number | null
  userName: string | null
  action: string
  tableName: string
  rowId: number
  oldValues: string | null
  newValues: string | null
  recordLabel?: string | null
}

export type BackupResponse = {
  fileName: string
  filePath: string
  databaseName: string
  createdAt: string
}

export class ApiError extends Error {
  status: number
  fields: Record<string, string>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.fields = fields
  }
}

const AUTH_LOST_EVENT = "schoolapp:unauthorized"
let csrfTokenCache: string | null = null

export function onUnauthorized(handler: () => void) {
  const listener = () => handler()
  window.addEventListener(AUTH_LOST_EVENT, listener)
  return () => window.removeEventListener(AUTH_LOST_EVENT, listener)
}

export function clearCsrfToken() {
  csrfTokenCache = null
}

function parseErrorFromPayload(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return { message: fallback, fields: {} as Record<string, string> }

  const record = payload as {
    message?: string
    error?: string
    detail?: string
    fields?: Record<string, string>
  }

  return {
    message: record.message ?? record.error ?? record.detail ?? fallback,
    fields: record.fields ?? {},
  }
}

async function readResponsePayload(response: Response) {
  const text = await response.text()
  if (!text) return null

  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

async function getCsrfToken(force = false) {
  if (!force && csrfTokenCache) return csrfTokenCache

  const response = await fetch("/api/auth/csrf", {
    credentials: "include",
    headers: { Accept: "application/json" },
  })

  if (!response.ok) {
    throw new ApiError(response.status, "Unable to load CSRF token")
  }

  const data = (await response.json()) as { token?: string }
  const cookieToken = document.cookie
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("XSRF-TOKEN="))
    ?.split("=")
    .slice(1)
    .join("=")

  const token = data.token ?? (cookieToken ? decodeURIComponent(cookieToken) : null)
  if (!token) {
    throw new ApiError(500, "CSRF token missing from response")
  }

  csrfTokenCache = token
  return token
}

type RequestOptions = {
  method?: string
  body?: unknown
  query?: Record<string, string | number | boolean | null | undefined>
  csrf?: boolean
  notifyUnauthorized?: boolean
  headers?: Record<string, string>
}

function withQuery(url: string, query?: RequestOptions["query"]) {
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue
    params.set(key, String(value))
  }
  const encoded = params.toString()
  return encoded ? `${url}?${encoded}` : url
}

async function request<T>(url: string, options: RequestOptions = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers }
  const method = options.method ?? "GET"
  const needsCsrf = options.csrf ?? method !== "GET"

  if (needsCsrf) {
    const csrfToken = await getCsrfToken()
    headers["X-XSRF-TOKEN"] = csrfToken
    headers["X-CSRF-TOKEN"] = csrfToken
  }

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json"
  }

  const response = await fetch(withQuery(url, options.query), {
    method,
    credentials: "include",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  if (response.status === 403 && needsCsrf && !retried) {
    clearCsrfToken()
    return request<T>(url, options, true)
  }

  const payload = await readResponsePayload(response)

  if (!response.ok) {
    if (response.status === 401 && options.notifyUnauthorized !== false && !url.includes("/api/auth/")) {
      window.dispatchEvent(new Event(AUTH_LOST_EVENT))
    }

    const parsed = parseErrorFromPayload(payload, "Request failed")
    throw new ApiError(response.status, parsed.message, parsed.fields)
  }

  return (payload as T) ?? ({} as T)
}

export async function getSetupStatus(): Promise<SetupStatus> {
  return request("/api/auth/setup-status", { notifyUnauthorized: false })
}

export async function getCurrentUser(): Promise<AuthUser> {
  return request("/api/auth/me", { notifyUnauthorized: false })
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return request("/api/dashboard")
}

export async function getFinanceDashboardSummary(
  academicYearId?: number,
): Promise<FinanceDashboardSummary> {
  return request("/api/finance/dashboard-summary", {
    query: { academicYearId },
  })
}

export async function getFinanceDashboardBreakdown(
  metric: string,
  academicYearId?: number,
): Promise<FinanceDashboardBreakdown> {
  return request<FinanceDashboardBreakdown>("/api/finance/dashboard-breakdown", {
    query: { metric, academicYearId },
  })
}

export async function setupAccount(payload: { username: string; password: string; fullName: string }) {
  const result = await request<SetupResponse>("/api/auth/setup", {
    method: "POST",
    body: payload,
    notifyUnauthorized: false,
  })
  clearCsrfToken()
  return result
}

export async function loginAccount(payload: { username: string; password: string }) {
  const user = await request<AuthUser>("/api/auth/login", {
    method: "POST",
    body: payload,
    notifyUnauthorized: false,
  })
  clearCsrfToken()
  return user
}

export async function recoverAccount(payload: { username: string; recoveryKey: string; newPassword: string }) {
  const result = await request<{ recoveryKey: string }>("/api/auth/recover", {
    method: "POST",
    body: payload,
    notifyUnauthorized: false,
  })
  clearCsrfToken()
  return result
}

export async function logoutAccount() {
  await request<void>("/api/auth/logout", { method: "POST", notifyUnauthorized: false })
  clearCsrfToken()
}

export async function searchStudents(query: {
  q?: string
  name?: string
  fatherName?: string
  admissionNumber?: string
  classId?: number
  yearId?: number
  grade?: string
  section?: string
  limit?: number
  offset?: number
  includeDiscontinued?: boolean
}) {
  return request<StudentListItem[]>("/api/students", { query })
}

export async function getActiveStudentCount() {
  return request<number>("/api/students/active-count")
}

export async function getStudent(id: number, viewSensitive = false) {
  return request<StudentDetail>(`/api/students/${id}`, { query: { viewSensitive } })
}

/**
 * Detail used by edit forms. Aadhaar values arrive masked ("********1234") for roles
 * without STUDENT_SENSITIVE_VIEW; asking for the full detail when allowed keeps the
 * form from being pre-filled with the mask and failing its own validation.
 */
export async function getStudentForEditing(id: number) {
  try {
    return await getStudent(id, true)
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return getStudent(id)
    throw error
  }
}

export async function updateStudent(
  id: number,
  payload: {
    admissionNumber: string
    name: string
    aadhaarNumber: string
    aadhaarShilaNumber?: string
    penNumber: string
    gender: string
    dateOfBirth: string
    category: string
    religion: string
    email?: string
    dateOfAdmission: string
    remarks?: string
  },
) {
  return request<StudentDetail>(`/api/students/${id}`, { method: "PUT", body: payload })
}

export async function updateFamily(
  id: number,
  payload: {
    fatherName: string
    motherName: string
    address: string
    contactNumber: string
    alternateContactNumber?: string
  },
) {
  return request<void>(`/api/families/${id}`, { method: "PUT", body: payload })
}

export async function listClasses(yearId?: number) {
  return request<SchoolClass[]>("/api/classes", { query: { yearId } })
}

export async function createClass(payload: { grade: string; section?: string; sortOrder?: number; academicYearId: number }) {
  return request<SchoolClass>("/api/classes", { method: "POST", body: payload })
}

export async function updateClass(id: number, payload: { grade: string; section?: string; sortOrder?: number }) {
  return request<SchoolClass>(`/api/classes/${id}`, { method: "PUT", body: payload })
}

export async function deactivateClass(id: number) {
  return request<void>(`/api/classes/${id}`, { method: "DELETE" })
}

export async function listDeactivatedClasses(yearId: number) {
  return request<SchoolClass[]>("/api/classes/deactivated", { query: { yearId } })
}

export async function getNextRollNumber(classId: number, yearId: number) {
  return request<number>(`/api/classes/${classId}/next-roll-number`, { query: { yearId } })
}

export async function activateClass(id: number) {
  return request<SchoolClass>(`/api/classes/${id}/activate`, { method: "PATCH" })
}

export async function exportClassesCsv(yearId: number) {
  return request<string>(`/api/classes/export?yearId=${yearId}`, { headers: { Accept: "text/csv" } })
}

export async function exportClassesXlsx(yearId: number) {
  const csrfToken = await getCsrfToken()
  const response = await fetch(`/api/classes/export-xlsx?yearId=${yearId}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "X-XSRF-TOKEN": csrfToken,
      "X-CSRF-TOKEN": csrfToken,
    },
  })
  if (!response.ok) {
    const text = await response.text()
    throw new ApiError(response.status, text || "Export failed")
  }
  return response.blob()
}

export async function importClassesCsv(payload: {
  csvText: string
  overwriteExisting: boolean
  academicYearId: number
}) {
  return request<{ imported: number; updated: number; skipped: number; status: string }>(
    "/api/classes/import",
    { method: "POST", body: payload }
  )
}

export async function listYears() {
  return request<AcademicYear[]>("/api/years")
}

export async function listRoutes() { return request<TransportRoute[]>("/api/routes") }
export async function listRouteStudents(routeId: number) { return request<RouteStudent[]>(`/api/routes/${routeId}/students`) }
export async function createRoute(payload: { name: string }) { return request<TransportRoute>("/api/routes", { method: "POST", body: payload }) }
export async function updateRoute(id: number, payload: { name: string }) { return request<TransportRoute>(`/api/routes/${id}`, { method: "PUT", body: payload }) }
export async function deactivateRoute(id: number) { return request<void>(`/api/routes/${id}`, { method: "DELETE" }) }
export async function activateRoute(id: number) { return request<TransportRoute>(`/api/routes/${id}/activate`, { method: "PATCH" }) }
export async function listRouteFares(routeId?: number, academicYearId?: number) { return request<RouteFare[]>("/api/route-fares", { query: { routeId, academicYearId } }) }
export async function createRouteFare(payload: { routeId: number; academicYearId: number; feeKindId: number; monthlyFare: number }) { return request<RouteFare>("/api/route-fares", { method: "POST", body: payload }) }
export async function updateRouteFare(id: number, payload: { feeKindId: number; monthlyFare: number; effectiveDate: string; remarks: string }) { return request<RouteFare>(`/api/route-fares/${id}`, { method: "PUT", body: payload }) }
export async function getRouteFareHistory(id: number) { return request<RouteFareHistory[]>(`/api/route-fares/${id}/history`) }
export async function getRouteAssignments(enrollmentId: number) { return request<RouteAssignment[]>(`/api/enrollments/${enrollmentId}/route-assignments`) }
export async function assignRoute(enrollmentId: number, payload: { routeId: number; startDate: string }) { return request<RouteAssignment>(`/api/enrollments/${enrollmentId}/route-assignments`, { method: "POST", body: payload }) }
export async function changeAssignedRoute(enrollmentId: number, payload: { routeId: number; previousEndDate: string; newStartDate: string; reason: string }) { return request<RouteAssignment>(`/api/enrollments/${enrollmentId}/route-assignments/change`, { method: "POST", body: payload }) }

export async function createYear(payload: { name: string; startDate: string; endDate: string }) {
  return request<AcademicYear>("/api/years", { method: "POST", body: payload })
}

export async function updateYear(id: number, payload: { name: string; startDate: string; endDate: string }) {
  return request<AcademicYear>(`/api/years/${id}`, { method: "PUT", body: payload })
}

export async function deleteYear(id: number) {
  return request<void>(`/api/years/${id}`, { method: "DELETE" })
}

export async function makeYearCurrent(id: number) {
  return request<AcademicYear>(`/api/years/${id}/make-current`, { method: "POST" })
}

export async function getClassRoster(classId: number, yearId: number) {
  return request<RosterRow[]>(`/api/classes/${classId}/roster`, { query: { yearId } })
}

export async function exportRosterCsv(classId: number, yearId: number) {
  return request<string>(`/api/classes/${classId}/roster/export-csv`, { query: { yearId } })
}

export async function exportRosterXlsx(classId: number, yearId: number) {
  const csrfToken = await getCsrfToken()
  const response = await fetch(`/api/classes/${classId}/roster/export-xlsx?yearId=${yearId}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "X-XSRF-TOKEN": csrfToken,
      "X-CSRF-TOKEN": csrfToken,
    },
  })
  if (!response.ok) {
    const text = await response.text()
    throw new ApiError(response.status, text || "Export failed")
  }
  return response.blob()
}

export async function importRosterCsv(classId: number, yearId: number, payload: {
  csvText: string
}) {
  return request<number>(`/api/classes/${classId}/roster/import-csv`, { query: { yearId }, method: "POST", body: payload })
}

export async function importRosterXlsx(classId: number, yearId: number, payload: {
  fileName: string
  contentBase64: string
}) {
  return request<number>(`/api/classes/${classId}/roster/import-xlsx`, { query: { yearId }, method: "POST", body: payload })
}

export async function getStudentEnrollments(studentId: number) {
  return request<EnrollmentView[]>(`/api/students/${studentId}/enrollments`)
}

export type MovementView = {
  id: number
  movementDate: string
  movementType: string | null
  reason: string
  fromClassId: number
  toClassId: number
  fromRollNumber: number
  toRollNumber: number
  fromGrade: string
  fromSection: string | null
  toGrade: string
  toSection: string | null
}

export async function getStudentMovements(studentId: number) {
  return request<MovementView[]>(`/api/students/${studentId}/movements`)
}

export type StudentNote = {
  id: number
  studentId: number
  note: string
  createdBy: number | null
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export async function getStudentNotes(studentId: number) {
  return request<StudentNote[]>(`/api/students/${studentId}/notes`)
}

export async function createStudentNote(studentId: number, note: string) {
  return request<StudentNote>(`/api/students/${studentId}/notes`, { method: "POST", body: { note } })
}

export async function updateStudentNote(studentId: number, noteId: number, note: string) {
  return request<StudentNote>(`/api/students/${studentId}/notes/${noteId}`, { method: "PUT", body: { note } })
}

export async function deleteStudentNote(studentId: number, noteId: number) {
  return request<void>(`/api/students/${studentId}/notes/${noteId}`, { method: "DELETE" })
}

export async function createEnrollment(payload: {
  studentId: number
  classId: number
  academicYearId: number
  rollNumber?: number
  concessionAmount: number
  concessionReason?: string
}) {
  return request<EnrollmentView>("/api/enrollments", { method: "POST", body: payload })
}

export async function updateEnrollment(
  id: number,
  payload: { rollNumber: number; concessionAmount: number; concessionReason?: string; concessionFrequency?: string },
) {
  return request<EnrollmentView>(`/api/enrollments/${id}`, { method: "PUT", body: payload })
}

export async function discontinueEnrollment(
  enrollmentId: number,
  payload: { discontinuationDate: string; reason: string; remarks?: string; duesCleared?: boolean },
) {
  return request<DiscontinuationResponse>(
    `/api/enrollments/${enrollmentId}/discontinuation`,
    { method: "POST", body: payload },
  )
}

export async function reactivateEnrollment(
  enrollmentId: number,
  payload: { reason: string; classId?: number; academicYearId?: number; rollNumber?: number },
) {
  return request<void>(
    `/api/enrollments/${enrollmentId}/discontinuation/reactivate`,
    { method: "PATCH", body: payload },
  )
}

export async function getDiscontinuation(enrollmentId: number) {
  return request<DiscontinuationResponse>(
    `/api/enrollments/${enrollmentId}/discontinuation`,
  )
}

export async function listAllDiscontinued({
  q,
  classId,
  yearId,
  duesStatus,
  limit,
  offset,
}: {
  q?: string
  classId?: number
  yearId?: number
  duesStatus?: string
  limit?: number
  offset?: number
}) {
  return request<Array<{
    id: number
    enrollmentId: number
    studentId: number
    studentName: string
    admissionNumber: string
    classId: number
    grade: string
    section: string | null
    academicYear: string
    discontinuationDate: string
    reason: string
    remarks: string | null
    duesCleared: boolean
    duesAmount: number | string
    duesStatus: string
    createdAt: string
  }>>(`/api/discontinued`, { query: { q, classId, yearId, duesStatus, limit, offset } })
}

export async function admitStudent(payload: Record<string, unknown>) {
  return request<AdmissionResult>("/api/admissions", { method: "POST", body: payload })
}

export async function getSiblingCandidates(payload: {
  fatherName: string
  motherName: string
  address: string
  contactNumber: string
  alternateContactNumber?: string
}) {
  return request<SiblingCandidate[]>("/api/students/sibling-candidates", { method: "POST", body: payload })
}

export async function previewPromotions(payload: {
  sourceAcademicYearId: number
  destinationAcademicYearId: number
  classMappings?: Array<{ sourceClassId: number; destinationClassId: number }>
  graduatingClassIds?: number[]
  passedOutStudentIds?: number[]
  excludedStudentIds?: number[]
  graduationDate?: string
  graduationRemarks?: string
}) {
  return request<PromotionPreview>("/api/promotions/preview", { method: "POST", body: payload })
}

export async function confirmPromotions(payload: {
  sourceAcademicYearId: number
  destinationAcademicYearId: number
  classMappings?: Array<{ sourceClassId: number; destinationClassId: number }>
  graduatingClassIds?: number[]
  passedOutStudentIds?: number[]
  excludedStudentIds?: number[]
  graduationDate?: string
  graduationRemarks?: string
}) {
  return request<PromotionPreview>("/api/promotions/confirm", { method: "POST", body: payload })
}

export async function listFeeKinds() {
  return request<FeeKind[]>("/api/fee-kinds")
}

export async function listAllFeeKinds() {
  return request<FeeKind[]>("/api/fee-kinds/all")
}

export async function getFeeKind(id: number) {
  return request<FeeKind>(`/api/fee-kinds/${id}`)
}

export async function getFeeKindUsage(id: number) {
  return request<FeeKindUsage>(`/api/fee-kinds/${id}/usage`)
}

export async function createFeeKind(payload: {
  name: string
  frequency: string
  description?: string
  isCompulsory?: boolean
}) {
  return request<FeeKind>("/api/fee-kinds", { method: "POST", body: payload })
}

export async function updateFeeKind(id: number, payload: {
  name: string
  frequency: string
  description?: string
  isCompulsory?: boolean
}) {
  return request<FeeKind>(`/api/fee-kinds/${id}`, { method: "PUT", body: payload })
}

export async function activateFeeKind(id: number) {
  return request<FeeKind>(`/api/fee-kinds/${id}/activate`, { method: "PATCH" })
}

export async function deleteFeeKind(id: number) {
  return request<void>(`/api/fee-kinds/${id}`, { method: "DELETE" })
}

export async function getFeeKindAssignmentsCount(id: number) {
  return request<number>(`/api/fee-kinds/${id}/assignments-count`)
}

export async function listFeeStructures(academicYearId?: number, classId?: number) {
  return request<FeeStructure[]>("/api/fees", { query: { academicYearId, classId } })
}

export type Concession = {
  enrollmentId: number
  studentId: number
  studentName: string
  admissionNumber: string
  academicYear: string
  amount: number
  frequency: string | null
  reason: string | null
}

export async function listConcessions(query?: { studentId?: number; academicYearId?: number }) {
  return request<Concession[]>("/api/finance/concessions", { query })
}

export async function getConcession(enrollmentId: number) {
  return request<Concession>(`/api/finance/concessions/${enrollmentId}`)
}

export async function applyConcessions(payload: {
  studentIds: number[]
  academicYearId: number
  amount: number
  frequency: string
  reason: string
}) {
  return request<Concession[]>("/api/finance/concessions/apply", { method: "POST", body: payload })
}

export async function updateConcession(enrollmentId: number, payload: {
  amount: number
  frequency: string
  reason: string
}) {
  return request<Concession>(`/api/finance/concessions/${enrollmentId}`, { method: "PUT", body: payload })
}

export async function deleteConcession(enrollmentId: number) {
  return request<void>(`/api/finance/concessions/${enrollmentId}`, { method: "DELETE" })
}

export async function getFeeStructure(id: number) {
  return request<FeeStructure>(`/api/fees/${id}`)
}

export async function getFeeStructureHistory(id: number) {
  return request<FeeStructureHistory[]>(`/api/fees/${id}/history`)
}

export async function createFeeStructure(payload: {
  classId: number
  academicYearId: number
  feeKindId: number
  amount: number
}) {
  return request<FeeStructure>("/api/fees", { method: "POST", body: payload })
}

export async function updateFeeStructure(id: number, payload: {
  amount: number
  effectiveDate: string
  remarks: string
}) {
  return request<FeeStructure>(`/api/fees/${id}`, { method: "PUT", body: payload })
}

export async function applyFeeToClasses(payload: {
  academicYearId: number
  feeKindId: number
  amount: number
  applyToAllClasses: boolean
  classIds?: number[]
}) {
  return request<FeeApplyResult>("/api/fees/apply", { method: "POST", body: payload })
}

export async function syncEnrollmentFees(enrollmentId: number) {
  return request<{ enrollmentId: number; syncedCount: number }>(`/api/fees/enrollments/${enrollmentId}/sync`, {
    method: "POST",
  })
}

export async function syncClassFees(classId: number, academicYearId: number) {
  return request<{ classId: number; syncedCount: number }>(
    `/api/fees/classes/${classId}/sync?academicYearId=${academicYearId}`,
    {
      method: "POST",
    },
  )
}

export async function getFinanceStatement(enrollmentId: number, asOfDate?: string) {
  return request<FinanceStatement>(`/api/finance/enrollments/${enrollmentId}/statement`, {
    query: { asOfDate },
  })
}

export type PreviousBalance = {
  studentId: number
  amount: number
  paid: number
  remaining: number
}

export async function getPreviousBalance(studentId: number) {
  return request<PreviousBalance>(`/api/finance/students/${studentId}/previous-balance`)
}

export async function savePreviousBalance(
  studentId: number,
  payload: { amount: number; remarks?: string },
) {
  return request<PreviousBalance>(`/api/finance/students/${studentId}/previous-balance`, {
    method: "POST",
    body: payload,
  })
}

export type PreviousBalanceRow = {
  studentId: number
  studentName: string
  admissionNumber: string
  amount: number
  paid: number
  remaining: number
  remarks: string | null
}

export async function listPreviousBalances(query?: string) {
  return request<PreviousBalanceRow[]>("/api/finance/students/previous-balances", {
    query: query ? { q: query } : undefined,
  })
}

export async function savePreviousBalancesBulk(payload: {
  entries: Array<{ studentId: number; amount: number }>
  remarks?: string
}) {
  return request<{ saved: number }>("/api/finance/students/previous-balances/bulk", {
    method: "POST",
    body: payload,
  })
}

export async function deletePreviousBalance(studentId: number) {
  return request<void>(`/api/finance/students/${studentId}/previous-balance`, {
    method: "DELETE",
  })
}

export type PayPreviousBalanceResult = {
  enrollmentId: number
  feeKindId: number
  amount: number
  remaining: number
}

export async function payTowardPreviousBalance(
  studentId: number,
  payload: {
    amount: number
    paidOn: string
    receiptNumber?: string
    paymentMode: string
    remarks?: string
  },
) {
  return request<PayPreviousBalanceResult>(`/api/finance/students/${studentId}/pay-previous-balance`, {
    method: "POST",
    body: payload,
  })
}

export async function createPayment(payload: {
  enrollmentId: number
  feeKindId: number
  amount: number
  paidOn: string
  receiptNumber?: string
  paymentMode: string
  remarks?: string
  concessionAmount?: number
  concessionReason?: string
}) {
  return request("/api/finance/payments", { method: "POST", body: payload })
}

export async function getAdminReport() {
  return request<ReportSummary>("/api/reports/admin")
}

export async function listRoles() {
  return request<Role[]>("/api/roles")
}

export async function createRole(payload: { name: string }) {
  return request<Role>("/api/roles", { method: "POST", body: payload })
}

export async function getRole(id: number) {
  return request<RoleDetail>(`/api/roles/${id}`)
}

export async function updateRole(id: number, payload: { name: string }) {
  return request<Role>(`/api/roles/${id}`, { method: "PUT", body: payload })
}

export async function updateRolePermissions(id: number, permissionIds: number[]) {
  return request<RoleDetail>(`/api/roles/${id}/permissions`, {
    method: "PUT",
    body: { permissionIds },
  })
}

export async function deleteRole(id: number) {
  return request<void>(`/api/roles/${id}`, { method: "DELETE" })
}

export async function listPermissions() {
  return request<Permission[]>("/api/permissions")
}

export type UserAccount = {
  id: number
  username: string
  fullName: string
  roleId: number
  roleName: string
  active: boolean
}

export async function listUsers() {
  return request<UserAccount[]>("/api/users")
}

export async function createUser(payload: {
  username: string
  password: string
  fullName: string
  roleId: number
  active?: boolean
}) {
  return request<UserAccount>("/api/users", { method: "POST", body: payload })
}

export async function updateUser(
  id: number,
  payload: { fullName: string; roleId: number; active: boolean; password?: string },
) {
  return request<UserAccount>(`/api/users/${id}`, { method: "PUT", body: payload })
}

export async function deleteUser(id: number) {
  return request<void>(`/api/users/${id}`, { method: "DELETE" })
}

export async function listAudit(query?: { limit?: number; offset?: number; action?: string; tableName?: string }) {
  return request<AuditEntry[]>("/api/audit", { query })
}

export async function createBackup(passphrase?: string) {
  return request<BackupResponse>("/api/backup", {
    method: "POST",
    body: passphrase ? { passphrase } : {},
  })
}

export async function getLatestBackup() {
  return request<{ createdAt: string | null }>("/api/backup/latest")
}

export type SchoolProfile = {
  id: number | null
  schoolName: string
  schoolCode: string
  address: string
  phone: string
  email: string
  backupDirectory: string
  autoBackupTime: string
  updatedAt: string | null
}

export type SchoolProfilePayload = {
  schoolName: string
  schoolCode?: string
  address?: string
  phone?: string
  email?: string
  backupDirectory?: string
  autoBackupTime?: string
}

export async function getSchoolProfile() {
  return request<SchoolProfile>("/api/school-profile")
}

export async function saveSchoolProfile(payload: SchoolProfilePayload) {
  return request<SchoolProfile>("/api/school-profile", { method: "PUT", body: payload })
}

export type DirectoryListing = {
  current: string
  parent: string | null
  directories: Array<{ name: string; path: string }>
  files: Array<{ name: string; path: string }>
}

export async function browseDirectories(path?: string, includeFiles = false) {
  return request<DirectoryListing>("/api/school-profile/browse-directories", {
    query: { path, includeFiles },
  })
}

export type PickedPath = { path: string | null }

export async function pickBackupDirectoryNative() {
  return request<PickedPath>("/api/school-profile/pick-directory", { method: "POST" })
}

export async function pickBackupFileNative() {
  return request<PickedPath>("/api/pick-file", { method: "POST" })
}

export type BackupRestoreResponse = {
  success: boolean
  backupFile: string
  status: string
  message: string
  targetDatabase: string
}

export async function restoreBackup(payload: { backupFile: string; passphrase?: string; confirm: boolean }) {
  return request<BackupRestoreResponse>("/api/restore", {
    method: "POST",
    body: payload,
  })
}

declare global {
  interface Window {
    desktop?: {
      pickBackupFolder?: () => Promise<string | null>
      pickBackupFile?: () => Promise<string | null>
      onExitBackupPrompt?: (cb: () => void) => () => void
      exitBackupDone?: () => void
    }
  }
}
