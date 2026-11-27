import { useState, useEffect } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { ChevronRight, Search } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SidePanel } from "@/components/ui/side-panel"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { Field, Input, Select } from "@/components/ui/input"
import { Pagination } from "@/components/ui/pagination"
import { listAllDiscontinued, listClasses, listYears, reactivateEnrollment } from "@/lib/api"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { AcademicYear, SchoolClass } from "@/lib/api"

const PAGE_SIZE = 50

function shortClass(grade?: string | null, section?: string | null) {
  if (!grade) return "—"
  return section ? `${grade}${section}` : grade
}

function duesBadge(duesStatus?: string | null) {
  const status = (duesStatus ?? "").toUpperCase()
  return status === "CLEARED" ? (
    <Badge tone="success" dot>
      Cleared
    </Badge>
  ) : (
    <Badge tone="danger" dot>
      Pending
    </Badge>
  )
}

export function DiscontinuedStudentsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [yearFilter, setYearFilter] = useState<string | null>(null)
  const [classFilter, setClassFilter] = useState<string | null>(null)
  const [duesFilter, setDuesFilter] = useState<"all" | "cleared" | "pending">("all")
  const [page, setPage] = useState(1)
  const [reactivatePanel, setReactivatePanel] = useState<{ enrollmentId: number; studentName: string; reason: string } | null>(null)
  const [reactivateReason, setReactivateReason] = useState("")
  const [reactivateAcademicYearId, setReactivateAcademicYearId] = useState<number | null>(null)
  const [reactivateClassId, setReactivateClassId] = useState<number | null>(null)
  const [reactivateRollNumber, setReactivateRollNumber] = useState("")
  const [reactivateYears, setReactivateYears] = useState<AcademicYear[]>([])
  const [reactivateClasses, setReactivateClasses] = useState<SchoolClass[]>([])
  const [reactivateErrors, setReactivateErrors] = useState<{
    reason?: string
    academicYearId?: string
    classId?: string
    rollNumber?: string
  }>({})
  const [reactivateFormError, setReactivateFormError] = useState<string | null>(null)

  const yearsQuery = useQuery({ queryKey: ["discontinued-years"], queryFn: listYears })
  const years: AcademicYear[] = yearsQuery.data ?? []

  // Classes for the selected year, or all classes when "all years" is selected.
  // Kept always enabled so the class filter stays clickable.
  const classesQuery = useQuery({
    queryKey: ["discontinued-classes", yearFilter],
    queryFn: () =>
      listClasses(yearFilter && yearFilter !== "all" ? Number(yearFilter) : undefined),
  })
  const classes: SchoolClass[] = classesQuery.data ?? []

  const duesStatus = duesFilter === "cleared" ? "CLEARED" : duesFilter === "pending" ? "PENDING" : undefined

  // Reset page whenever any filter changes.
  useEffect(() => {
    setPage(1)
  }, [search, yearFilter, classFilter, duesFilter])

  const query = useQuery({
    queryKey: ["discontinued", yearFilter, classFilter, duesFilter, search, page],
    queryFn: () =>
      listAllDiscontinued({
        q: search || undefined,
        classId: classFilter ? Number(classFilter) : undefined,
        yearId: yearFilter && yearFilter !== "all" ? Number(yearFilter) : undefined,
        duesStatus,
        limit: PAGE_SIZE + 1,
        offset: (page - 1) * PAGE_SIZE,
      }),
  })

  // Load academic years and default to the current year for the reactivate panel.
  useEffect(() => {
    void listYears().then((yrs) => {
      setReactivateYears(yrs)
      if (reactivateAcademicYearId === null) {
        const current = yrs.find((y) => y.isCurrent ?? y.current)
        if (current) setReactivateAcademicYearId(current.id)
      }
    })
  }, [])

  useEffect(() => {
    setReactivateClassId(null)
    setReactivateRollNumber("")
    if (!reactivateAcademicYearId) {
      setReactivateClasses([])
      return
    }
    void listClasses(reactivateAcademicYearId).then(setReactivateClasses)
  }, [reactivateAcademicYearId])

  const reactivateMutation = useMutation({
    mutationFn: () => {
      if (!reactivatePanel) throw new Error("No enrollment selected")
      return reactivateEnrollment(reactivatePanel.enrollmentId, {
        reason: reactivateReason.trim(),
        classId: reactivateClassId ?? undefined,
        academicYearId: reactivateAcademicYearId ?? undefined,
        rollNumber: Number(reactivateRollNumber),
      })
    },
    onSuccess: () => {
            setReactivatePanel(null)
            setReactivateReason("")
            setReactivateClassId(null)
            setReactivateRollNumber("")
            setReactivateErrors({})
            setReactivateFormError(null)
      void queryClient.invalidateQueries({ queryKey: ["discontinued"] })
    },
    onError: (error) => {
      setReactivateFormError(error instanceof Error ? error.message : "Failed to reactivate student.")
    },
  })

  const allRows = query.data ?? []
  const rows = allRows.slice(0, PAGE_SIZE)
  const hasNext = allRows.length > PAGE_SIZE
  const startRow = (page - 1) * PAGE_SIZE + 1
  const endRow = startRow + rows.length - 1

  return (
    <div>
      <PageHeader
        title="Discontinued Students"
        description="Students who have graduated or exited. Filter by class, year, and dues status."
        actions={
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Field label="Search" htmlFor="discontinued-search" className="w-72 sm:w-96">
              <span className="relative block w-full">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="discontinued-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Student name or admission number"
                  className="pl-8 w-full"
                />
              </span>
            </Field>
            <Field label="Academic year">
              <Select
                value={yearFilter ?? "all"}
                onChange={(event) => setYearFilter(event.target.value === "all" ? null : event.target.value)}
                className="w-[150px]"
              >
                <option value="all">All years</option>
                {years.map((y) => (
                  <option key={y.id} value={String(y.id)}>
                    {y.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Class">
              <Select
                value={classFilter ?? "all"}
                onChange={(event) => setClassFilter(event.target.value === "all" ? null : event.target.value)}
                className="w-[150px]"
              >
                <option value="all">All classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.grade}{c.section ? ` - ${c.section}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Dues status">
              <Select
                value={duesFilter}
                onChange={(event) => setDuesFilter(event.target.value as "all" | "cleared" | "pending")}
                className="w-[150px]"
              >
                <option value="all">All dues</option>
                <option value="cleared">Dues cleared</option>
                <option value="pending">Dues pending</option>
              </Select>
            </Field>
          </div>
        }
      />

      {query.isLoading ? (
        <LoadingState label="Loading discontinued students..." />
      ) : query.error instanceof Error ? (
        <Alert tone="error">{query.error.message}</Alert>
      ) : rows.length === 0 ? (
        <EmptyState title="No discontinued students">
          {search || yearFilter || classFilter || duesFilter !== "all"
            ? "No discontinued students match the selected filters."
            : "No students have been discontinued yet."}
        </EmptyState>
      ) : (
        <>
          {reactivateFormError ? (
            <div className="mb-3">
              <Alert tone="error">{reactivateFormError}</Alert>
            </div>
          ) : null}
          <Table
            footer={
              <p className="tnum text-[12px] text-slate-500">
                Rows {startRow}–{endRow}{hasNext ? ", more available" : ""}
              </p>
            }
          >
            <THead>
              <Th>Student</Th>
              <Th className="w-40">Admission no.</Th>
              <Th className="w-40">Class</Th>
              <Th className="w-40">Year</Th>
              <Th className="w-48">Discontinued on</Th>
              <Th className="w-40">Dues</Th>
              <Th className="w-40">
                <span className="sr-only">Reactivate student</span>
              </Th>
              <Th className="w-32">
                <span className="sr-only">Open record</span>
              </Th>
            </THead>
            <TBody>
              {rows.map((d) => (
                <tr key={d.enrollmentId} className="group hover:bg-slate-50/80">
                  <Td>
                    <Link
                      to={`/students/discontinued/${d.studentId}?enrollmentId=${d.enrollmentId}`}
                      className="font-medium text-slate-900 group-hover:text-teal-800 group-hover:underline"
                    >
                      {d.studentName}
                    </Link>
                  </Td>
                  <Td className="tnum whitespace-nowrap text-slate-600">
                    {d.admissionNumber}
                  </Td>
                  <Td className="whitespace-nowrap text-slate-600">
                    {shortClass(d.grade, d.section)}
                  </Td>
                  <Td className="whitespace-nowrap text-slate-600">
                    {d.academicYear}
                  </Td>
                  <Td className="tnum text-[12px] text-slate-500">
                    {formatDate(d.discontinuationDate)}
                  </Td>
                  <Td>{duesBadge(d.duesStatus)}</Td>
                  <Td className="px-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setReactivatePanel({ enrollmentId: d.enrollmentId, studentName: d.studentName, reason: d.reason })
                        setReactivateReason("")
                        setReactivateClassId(null)
                        setReactivateRollNumber("")
                        setReactivateErrors({})
                        setReactivateFormError(null)
                      }}
                      disabled={reactivateMutation.isPending}
                    >
                      {reactivateMutation.isPending && reactivatePanel?.enrollmentId === d.enrollmentId
                        ? "Reactivating..."
                        : "Reactivate"}
                    </Button>
                  </Td>
                  <Td className="px-2">
                    <Link to={`/students/discontinued/${d.studentId}?enrollmentId=${d.enrollmentId}`} aria-label={`Open ${d.studentName}`}>
                      <ChevronRight
                        aria-hidden
                        className="h-4 w-4 text-slate-300 group-hover:text-slate-500"
                      />
                    </Link>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
          <div className="mt-3 flex items-center justify-between">
            <Pagination
              page={page}
              hasNext={hasNext}
              onNext={() => setPage((p) => p + 1)}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
            />
          </div>
        </>
      )}

      <SidePanel
        open={reactivatePanel != null}
        title="Reactivate student"
        subtitle={`Restore ${reactivatePanel?.studentName ?? ""} to active enrollment status.`}
        onClose={() => {
          setReactivatePanel(null)
          setReactivateReason("")
          setReactivateErrors({})
          setReactivateFormError(null)
        }}
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setReactivatePanel(null)
                setReactivateReason("")
                setReactivateErrors({})
                setReactivateFormError(null)
              }}
              disabled={reactivateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => {
                if (!reactivateReason.trim()) {
                  setReactivateErrors({ reason: "Reason is required" })
                  setReactivateFormError(null)
                  return
                }
                setReactivateErrors({})
                setReactivateFormError(null)
                reactivateMutation.mutate()
              }}
              disabled={reactivateMutation.isPending}
            >
              {reactivateMutation.isPending ? "Reactivating..." : "Reactivate"}
            </Button>
          </div>
        }
      >
        {reactivateFormError ? (
          <div className="mb-3">
            <Alert tone="error">{reactivateFormError}</Alert>
          </div>
        ) : null}

        {reactivatePanel?.reason.startsWith("Passed out student in academic ") ? (
          <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 p-3">
            <p className="text-[12px] text-rose-800">
              <strong>Warning:</strong> This student is a pass-out. Reactivating is not advised; it will restore them as an active student in the current session. Proceed only if this is intentional.
            </p>
          </div>
        ) : null}

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            const nextErrors: {
              reason?: string
              academicYearId?: string
              classId?: string
              rollNumber?: string
            } = {}
            if (!reactivateReason.trim()) {
              nextErrors.reason = "Reason is required"
            }
            if (!reactivateAcademicYearId) {
              nextErrors.academicYearId = "Academic year is required"
            }
            if (!reactivateClassId) {
              nextErrors.classId = "Class is required"
            }
            const roll = Number(reactivateRollNumber)
            if (!reactivateRollNumber.trim() || !Number.isFinite(roll) || roll <= 0) {
              nextErrors.rollNumber = "Enter a valid roll number"
            }
            if (Object.keys(nextErrors).length > 0) {
              setReactivateErrors(nextErrors)
              setReactivateFormError(null)
              return
            }
            setReactivateErrors({})
            setReactivateFormError(null)
            reactivateMutation.mutate()
          }}
        >
          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Reason for reactivation
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <textarea
              id="reactivate-reason"
              value={reactivateReason}
              onChange={(event) => setReactivateReason(event.target.value)}
              className={cn(
                "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-500",
                "focus-visible:ring-2 focus-visible:ring-teal-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                reactivateErrors.reason ? "border-rose-500" : "border-slate-300",
              )}
              required
              rows={3}
              placeholder="e.g. Student rejoining after gap year, data entry correction, etc."
            />
            {reactivateErrors.reason ? (
              <p className="mt-1 text-[12px] text-rose-600">{reactivateErrors.reason}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Academic year
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <select
              id="reactivate-academic-year"
              value={reactivateAcademicYearId ?? ""}
              onChange={(event) => {
                const v = event.target.value
                setReactivateAcademicYearId(v ? Number(v) : null)
              }}
              required
              className={cn(
                "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm",
                "focus-visible:ring-2 focus-visible:ring-teal-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                reactivateErrors.academicYearId ? "border-rose-500" : "border-slate-300",
              )}
            >
              <option value="">Select academic year</option>
              {reactivateYears.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                  {(year.isCurrent ?? year.current) ? " (current)" : ""}
                </option>
              ))}
            </select>
            {reactivateErrors.academicYearId ? (
              <p className="mt-1 text-[12px] text-rose-600">{reactivateErrors.academicYearId}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Class
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <select
              id="reactivate-class"
              value={reactivateClassId ?? ""}
              onChange={(event) => {
                const v = event.target.value
                setReactivateClassId(v ? Number(v) : null)
              }}
              required
              disabled={!reactivateAcademicYearId}
              className={cn(
                "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm",
                "focus-visible:ring-2 focus-visible:ring-teal-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                reactivateErrors.classId ? "border-rose-500" : "border-slate-300",
              )}
            >
              <option value="">Select class</option>
              {reactivateClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.grade}{c.section ? c.section : ""}
                </option>
              ))}
            </select>
            {reactivateErrors.classId ? (
              <p className="mt-1 text-[12px] text-rose-600">{reactivateErrors.classId}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-700">
              Roll number
              <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <input
              id="reactivate-roll-number"
              type="number"
              value={reactivateRollNumber}
              onChange={(event) => setReactivateRollNumber(event.target.value)}
              required
              min="1"
              className={cn(
                "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm",
                "focus-visible:ring-2 focus-visible:ring-teal-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                reactivateErrors.rollNumber ? "border-rose-500" : "border-slate-300",
              )}
            />
            {reactivateErrors.rollNumber ? (
              <p className="mt-1 text-[12px] text-rose-600">{reactivateErrors.rollNumber}</p>
            ) : null}
          </div>

          <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 mt-2">
            <p className="text-[12px] text-teal-800">
              <strong>Note:</strong> Reactivating will restore the enrollment to ACTIVE status.
              The student will once again appear in class rosters and student lists.
            </p>
          </div>
        </form>
      </SidePanel>
    </div>
  )
}
