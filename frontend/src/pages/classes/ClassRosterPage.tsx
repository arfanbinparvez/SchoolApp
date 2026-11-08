import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router-dom"
import { ChevronRight, Download, Plus, X } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Button } from "@/components/ui/button"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import {
  activateClass,
  exportClassesXlsx,
  listClasses,
  listDeactivatedClasses,
  listYears,
} from "@/lib/api"
import { asBool, classTitle } from "@/lib/format"
import { cn } from "@/lib/utils"

function academicGradeOrder(grade: string) {
  const value = grade.toLowerCase().trim().replace(/^(class|grade|standard|std)\s*/, "").replace(/[^a-z0-9]/g, "")
  if (["prenursery", "preprimary", "playgroup", "pg"].includes(value)) return -1
  if (["nursery", "nur"].includes(value)) return 0
  if (["lkg", "lowerkg", "lowerkindergarten"].includes(value)) return 1
  if (["ukg", "upperkg", "upperkindergarten"].includes(value)) return 2
  const roman: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 }
  const romanWithStream = value.match(/^(xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)/)?.[1]
  const numeric = value.match(/^(\d{1,2})(?:st|nd|rd|th)?/)?.[1]
  const numericGrade = numeric ? Number(numeric) : null
  const gradeNumber = numericGrade ?? roman[romanWithStream ?? ""]
  return gradeNumber && gradeNumber >= 1 && gradeNumber <= 12 ? gradeNumber + 2 : null
}

function sortClasses<T extends { grade: string; section: string | null; sortOrder: number }>(items: T[]) {
  return [...items].sort((a, b) => {
    const aGrade = academicGradeOrder(a.grade)
    const bGrade = academicGradeOrder(b.grade)
    if (aGrade !== null && bGrade !== null && aGrade !== bGrade) return aGrade - bGrade
    if (aGrade !== null && bGrade === null) return -1
    if (aGrade === null && bGrade !== null) return 1
    if (aGrade === null && bGrade === null && a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder
    return (a.section ?? "").localeCompare(b.section ?? "", undefined, { numeric: true, sensitivity: "base" })
      || a.sortOrder - b.sortOrder
      || a.grade.localeCompare(b.grade, undefined, { numeric: true, sensitivity: "base" })
  })
}

export function ClassRosterPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [showDeactivated, setShowDeactivated] = useState(false)

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const currentYear = (yearsQuery.data ?? []).find((year) => asBool(year.isCurrent, year.current))
  const requestedYearId = searchParams.get("yearId")
  const validRequestedYear = (yearsQuery.data ?? []).some((year) => String(year.id) === requestedYearId)
  const selectedYearId = validRequestedYear ? requestedYearId! : String(currentYear?.id ?? yearsQuery.data?.[0]?.id ?? "")
  const classesQuery = useQuery({
    queryKey: ["classes", selectedYearId],
    queryFn: () => listClasses(Number(selectedYearId)),
    enabled: Boolean(selectedYearId),
  })
  const deactivatedQuery = useQuery({
    queryKey: ["classes-deactivated", selectedYearId],
    queryFn: () => listDeactivatedClasses(Number(selectedYearId)),
    enabled: showDeactivated && Boolean(selectedYearId),
  })

  const classes = sortClasses(classesQuery.data ?? [])
  const deactivated = sortClasses(deactivatedQuery.data ?? [])

  const activateMutation = useMutation({
    mutationFn: (id: number) => activateClass(id),
    onSuccess: () => {
      void classesQuery.refetch()
      void deactivatedQuery.refetch()
    },
  })

  const [activateError, setActivateError] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const handleActivate = (id: number) => {
    setActivateError(null)
    activateMutation.mutate(id, {
      onError: (error) => {
        setActivateError(error instanceof Error ? error.message : "Unable to activate class")
      },
    })
  }

  const changeYear = (value: string) => {
    setSearchParams(value ? { yearId: value } : {})
    setShowDeactivated(false)
  }

  const exportXlsxMutation = useMutation({
    mutationFn: () => exportClassesXlsx(Number(selectedYearId)),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "classes.xlsx"
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    },
    onError: (error) => {
      setExportError(error instanceof Error ? error.message : "Excel export failed")
    },
  })

  return (
    <div>
      <PageHeader
        title="Class roster"
        description={currentYear ? `${currentYear.name} · current academic year` : "View classes and open their rosters"}
        actions={
          null
        }
      />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label htmlFor="class-list-year" className="text-[13px] font-medium text-slate-700">View classes for academic year</label>
          <select
            id="class-list-year"
            aria-label="View classes for academic year"
            value={selectedYearId}
            onChange={(event) => changeYear(event.target.value)}
            className="ml-1 h-10 min-w-64 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-xs outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/15"
            disabled={yearsQuery.isLoading || !(yearsQuery.data?.length)}
          >
            {(yearsQuery.data ?? []).map((year) => <option key={year.id} value={year.id}>{year.name}{asBool(year.isCurrent, year.current) ? " (Current)" : ""}</option>)}
          </select>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">Classes and their status are specific to the selected academic year.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to={`/classes/new${selectedYearId ? `?yearId=${selectedYearId}` : ""}`} className={cn(buttonVariants())}>
            <Plus aria-hidden className="h-4 w-4" /> Add class
          </Link>
          <Button
            variant={showDeactivated ? "outline" : "default"}
            size="sm"
            onClick={() => setShowDeactivated((prev) => !prev)}
            disabled={!selectedYearId}
          >
            {showDeactivated ? <><X className="h-3.5 w-3.5" /> Hide deactivated</> : <><Plus className="h-3.5 w-3.5" /> Show deactivated</>}
          </Button>
          <Button
            size="sm"
            onClick={() => exportXlsxMutation.mutate()}
            disabled={exportXlsxMutation.isPending}
          >
            {exportXlsxMutation.isPending ? "Exporting XLSX…" : <><Download className="h-3.5 w-3.5" /> Excel</>}
          </Button>
        </div>
      </div>

      {classesQuery.isLoading ? <LoadingState label="Loading classes..." /> : null}
      {classesQuery.error instanceof Error ? <Alert tone="error">{classesQuery.error.message}</Alert> : null}
      {exportError ? <Alert tone="error">{exportError}</Alert> : null}

      {!classesQuery.isLoading && !classesQuery.error && classes.length === 0 ? (
        <EmptyState
          title="No classes yet"
          action={
            <Link to={`/classes/new${selectedYearId ? `?yearId=${selectedYearId}` : ""}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
              Create the first class
            </Link>
          }
        >
          A class holds the roster for one grade and section.
        </EmptyState>
      ) : null}

      {classes.length > 0 ? (
        <Table
          footer={
            <p className="tnum text-[12px] text-slate-500">
              {classes.length} {classes.length === 1 ? "class" : "classes"}
            </p>
          }
        >
          <THead>
            <Th>Class</Th>
            <Th className="w-40">Status</Th>
            <Th className="w-40">Total students</Th>
            <Th className="w-40">
              <span className="sr-only">Open roster</span>
            </Th>
          </THead>
          <TBody>
            {classes.map((schoolClass) => {
              const active = asBool(schoolClass.isActive, schoolClass.active)
              return (
                <tr key={schoolClass.id} className="group hover:bg-slate-50/80">
                  <Td>
                    <Link
                      to={`/classes/${schoolClass.id}${selectedYearId ? `?yearId=${selectedYearId}` : ""}`}
                      className="font-medium text-slate-900 group-hover:text-teal-800 group-hover:underline"
                    >
                      {classTitle(schoolClass.grade, schoolClass.section)}
                    </Link>
                  </Td>
                  <Td>
                    <Badge tone={active ? "success" : "danger"} dot>
                      {active ? "Active" : "Inactive"}
                    </Badge>
                  </Td>
                  <Td className="text-right tnum">
                    {schoolClass.studentCount ?? 0}
                  </Td>
                  <Td className="text-right">
                    <Link
                      to={`/classes/${schoolClass.id}${selectedYearId ? `?yearId=${selectedYearId}` : ""}`}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-teal-800 hover:underline"
                    >
                      Open roster
                      <ChevronRight aria-hidden className="h-3.5 w-3.5" />
                    </Link>
                  </Td>
                </tr>
              )
            })}
          </TBody>
        </Table>
      ) : null}

      {showDeactivated && (
        <div className="mt-6">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Deactivated classes
          </h3>
          {deactivatedQuery.isLoading ? (
            <LoadingState label="Loading deactivated classes..." />
          ) : deactivatedQuery.error instanceof Error ? (
            <Alert tone="error">{deactivatedQuery.error.message}</Alert>
          ) : deactivated.length === 0 ? (
            <p className="mt-2 text-[13px] text-slate-500">No deactivated classes.</p>
          ) : (
            <>
              {activateError ? (
                <div className="mb-3">
                  <Alert tone="error">{activateError}</Alert>
                </div>
              ) : null}
              <Table>
                <THead>
                  <Th>Class</Th>
                  <Th className="w-40">Status</Th>
                  <Th className="w-40">
                    <span className="sr-only">Activate</span>
                  </Th>
                </THead>
                <TBody>
                  {deactivated.map((schoolClass) => (
                    <tr key={schoolClass.id} className="hover:bg-rose-50/60">
                      <Td>
                        <span className="font-medium text-slate-900">
                          {classTitle(schoolClass.grade, schoolClass.section)}
                        </span>
                      </Td>
                      <Td>
                        <Badge tone="danger" dot>
                          Inactive
                        </Badge>
                      </Td>
                      <Td className="text-right">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleActivate(schoolClass.id)}
                          disabled={activateMutation.isPending}
                        >
                          {activateMutation.isPending ? "Activating..." : "Activate"}
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            </>
          )}
        </div>
      )}
    </div>
  )
}
