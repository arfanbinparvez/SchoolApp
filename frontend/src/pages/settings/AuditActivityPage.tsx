import { useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { ArrowLeft, Clock } from "lucide-react"
import { listAudit, type AuditEntry } from "@/lib/api"
import { formatDateTime } from "@/lib/format"

const PAGE_SIZE = 50

const AUDIT_TABLE_LABELS: Record<string, string> = {
  academic_year: "academic year",
  app_user: "user account",
  backup_record: "backup",
  class: "class",
  concession: "concession",
  enrollment: "student enrollment",
  enrollment_discontinuation: "student discontinuation",
  family: "family",
  fee_charge: "fee charge",
  fee_kind: "fee type",
  fee_payment: "payment",
  fee_structure: "fee structure",
  movement: "student movement",
  payment_reversal: "payment reversal",
  permission: "permission",
  restore_record: "restore",
  role: "role",
  role_permission: "role permission",
  rollover_event: "year rollover",
  route: "transport route",
  route_fare: "route fare",
  school_profile: "school profile",
  student: "student",
  student_notes: "student note",
  student_previous_balance: "previous balance",
  student_route: "route assignment",
}

function auditTableLabel(tableName: string) {
  return AUDIT_TABLE_LABELS[tableName] ?? tableName.replace(/_/g, " ")
}

const AUDIT_NAME_KEYS = [
  "name",
  "student_name",
  "school_name",
  "username",
  "full_name",
  "file_name",
  "admission_number",
  "receipt_number",
]

const AUDIT_DETAIL_KEYS = ["amount", "receipt_number", "admission_number", "roll_number", "contact_number"]

// Tables where the record label refers to a person, so "for X" reads naturally
const PERSON_TABLES = new Set([
  "fee_payment",
  "fee_charge",
  "concession",
  "student_previous_balance",
  "payment_reversal",
  "enrollment",
  "enrollment_movement",
  "enrollment_discontinuation",
  "movement",
  "student",
  "student_notes",
  "student_route",
])

function parseAuditJson(raw: string | null): Record<string, unknown> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function auditFallbackName(entry: AuditEntry) {
  const values = { ...parseAuditJson(entry.oldValues), ...parseAuditJson(entry.newValues) }
  for (const key of AUDIT_NAME_KEYS) {
    const value = values[key]
    if (typeof value === "string" && value.trim()) return value.trim()
  }
  return null
}

function auditDetails(entry: AuditEntry) {
  const values = { ...parseAuditJson(entry.oldValues), ...parseAuditJson(entry.newValues) }
  const parts: string[] = []

  for (const key of AUDIT_DETAIL_KEYS) {
    const value = values[key]
    if (value === undefined || value === null || value === "") continue
    if (key === "amount") {
      const num = Number(value)
      if (!Number.isNaN(num)) parts.push(`amount ${num.toLocaleString()}`)
    } else {
      parts.push(`${key.replace(/_/g, " ")} ${value}`)
    }
    if (parts.length >= 2) break
  }

  return parts
}

function articleFor(word: string) {
  return /^[aeiou]/i.test(word) ? "an" : "a"
}

function describeAuditEntry(entry: AuditEntry) {
  const what = auditTableLabel(entry.tableName)
  let verb: string
  switch (entry.action) {
    case "INSERT":
      verb = "Added"
      break
    case "UPDATE":
      verb = "Updated"
      break
    case "DELETE":
      verb = "Removed"
      break
    default:
      verb = entry.action
  }

  let sentence = `${verb} ${articleFor(what)} ${what}`

  const label = entry.recordLabel ?? auditFallbackName(entry)
  if (label) {
    sentence += PERSON_TABLES.has(entry.tableName) ? ` for ${label}` : ` (${label})`
  }

  const details = auditDetails(entry)
  if (details.length > 0) {
    sentence += `, ${details.join(", ")}`
  }

  sentence += entry.userName ? ` by ${entry.userName}` : " by system"
  return sentence
}

export function AuditActivityPage() {
  const [offset, setOffset] = useState(0)
  const auditQuery = useQuery({
    queryKey: ["audit", offset],
    queryFn: () => listAudit({ limit: PAGE_SIZE, offset }),
  })

  const entries = auditQuery.data ?? []
  const hasMore = entries.length === PAGE_SIZE

  return (
    <div className="max-w-5xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Settings"
        title="Audit activity"
        description="A readable history of changes made in the app."
        actions={
          <Link to="/settings">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to settings
            </Button>
          </Link>
        }
      />

      <Card>
        <div className="px-5 pt-5 pb-2 flex items-center gap-3">
          <div className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-slate-100 text-slate-700">
            <Clock className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Recent activity</h2>
            <p className="text-[12px] text-slate-500">Latest changes, newest first.</p>
          </div>
        </div>
        <div className="px-5 pb-5">
          {auditQuery.isLoading ? <LoadingState label="Loading activity..." /> : null}
          {auditQuery.error instanceof Error ? <Alert tone="warning">{auditQuery.error.message}</Alert> : null}
          {entries.length > 0 ? (
            <Table className="mt-3">
              <THead>
                <Th>When</Th>
                <Th>Activity</Th>
              </THead>
              <TBody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="text-sm">
                    <Td className="whitespace-nowrap">{formatDateTime(entry.occurredAt)}</Td>
                    <Td className="font-medium text-slate-700">{describeAuditEntry(entry)}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          ) : null}
          {entries.length === 0 && !auditQuery.isLoading && !auditQuery.error ? (
            <EmptyState title="No activity yet">Changes will appear here.</EmptyState>
          ) : null}

          <div className="mt-4 flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
              disabled={offset === 0 || auditQuery.isLoading}
            >
              ← Newer
            </Button>
            <span className="text-[12px] text-slate-500">
              Showing {offset + 1}–{offset + entries.length}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOffset((current) => current + PAGE_SIZE)}
              disabled={!hasMore || auditQuery.isLoading}
            >
              Older →
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
