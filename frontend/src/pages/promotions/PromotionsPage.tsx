import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field, Select } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { confirmPromotions, getClassRoster, listClasses, listYears, previewPromotions, type SchoolClass } from "@/lib/api"
import { asBool, classLabel } from "@/lib/format"

function gradeInfo(grade: string) {
  const normalized = grade.toLowerCase().trim().replace(/^(class|grade|standard|std)\s*/, "")
  const compact = normalized.replace(/[^a-z0-9]/g, "")
  if (["nursery", "nur", "preprimary"].includes(compact)) return { rank: 0, stream: "" }
  if (["lkg", "lowerkg", "lowerkindergarten"].includes(compact)) return { rank: 1, stream: "" }
  if (["ukg", "upperkg", "upperkindergarten"].includes(compact)) return { rank: 2, stream: "" }
  const roman: Record<string, number> = { x: 10, xi: 11, xii: 12 }
  if (roman[compact]) return { rank: roman[compact] + 2, stream: "" }

  const romanWithStream = normalized.match(/^(xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)(?:\s*[-–:]\s*|\s+)?(.*)$/)
  if (romanWithStream) {
    const romanValues: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 }
    return { rank: romanValues[romanWithStream[1]] + 2, stream: romanWithStream[2].replace(/[^a-z0-9]/g, "") }
  }

  // School class names may include a stream in the grade field, e.g. "11 - PCM".
  // Use the leading grade number and retain the suffix so PCM maps to PCM, not PCB.
  const numeric = normalized.match(/^(\d{1,2})(?:st|nd|rd|th)?(?:\s*[-–:]\s*|\s+)?(.*)$/)
  if (numeric) {
    const value = Number(numeric[1])
    if (value >= 1 && value <= 12) return { rank: value + 2, stream: numeric[2].replace(/[^a-z0-9]/g, "") }
  }
  return { rank: null, stream: "" }
}

function isGrade12(item: SchoolClass) {
  return gradeInfo(item.grade).rank === 14
}

function sameSection(source: string | null, destination: string | null) {
  return (source?.trim().toLowerCase() ?? "") === (destination?.trim().toLowerCase() ?? "")
}

function classSection(item: SchoolClass, stream: string) {
  // Some older class records store "5 - A" in grade with no separate section.
  return item.section?.trim() || (stream.length === 1 ? stream : null)
}

function classStream(item: SchoolClass, stream: string) {
  // A single-letter grade suffix is a section label; longer suffixes are streams such as PCM.
  return !item.section?.trim() && stream.length === 1 ? "" : stream
}

function inferNextGradeForDisplay(sourceGrade: string, sourceSection: string | null) {
  const normalized = sourceGrade.trim().replace(/^(class|grade|standard|std)\s*/i, "")
  const base = normalized.replace(/\s*[-–:]\s*.*$/, "").trim()
  const section = sourceSection?.trim() || (normalized.match(/(?:^|[-–:])\s*([A-Za-z])\s*$/)?.[1] ?? null)
  const canonical = base.toLowerCase().replace(/[^a-z0-9]/g, "")

  if (["prenursery", "preprimary", "playgroup", "pg"].includes(canonical)) return { grade: "Nursery", section }
  if (["nursery", "nur"].includes(canonical)) return { grade: "LKG", section }
  if (["lkg", "lowerkg", "lowerkindergarten"].includes(canonical)) return { grade: "UKG", section }
  if (["ukg", "upperkg", "upperkindergarten"].includes(canonical)) return { grade: "1", section }

  const numeric = Number(base)
  if (!Number.isNaN(numeric) && numeric >= 1 && numeric <= 12) return { grade: String(numeric + 1), section }

  return null
}

function active(classes: SchoolClass[]) {
  return classes.filter((item) => asBool(item.isActive, item.active) || item.isActive === undefined)
}

export function PromotionsPage() {
  const queryClient = useQueryClient()
  const [sourceYearId, setSourceYearId] = useState("")
  const [destinationYearId, setDestinationYearId] = useState("")
  const [selectedGraduatingIds, setSelectedGraduatingIds] = useState<number[]>([])
  const [graduationAcknowledged, setGraduationAcknowledged] = useState(false)
  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const sourceClassesQuery = useQuery({ queryKey: ["classes", sourceYearId], queryFn: () => listClasses(Number(sourceYearId)), enabled: Boolean(sourceYearId) })
  const destinationClassesQuery = useQuery({ queryKey: ["classes", destinationYearId], queryFn: () => listClasses(Number(destinationYearId)), enabled: Boolean(destinationYearId) })
  const sourceClasses = useMemo(() => active(sourceClassesQuery.data ?? []), [sourceClassesQuery.data])
  const destinationClasses = useMemo(() => active(destinationClassesQuery.data ?? []), [destinationClassesQuery.data])
  const grade12Classes = sourceClasses.filter(isGrade12)
  const studentRosterQuery = useQuery({
    queryKey: ["promotion-graduating-rosters", sourceYearId, grade12Classes.map((item) => item.id)],
    queryFn: async () => Promise.all(grade12Classes.map(async (item) => ({ classId: item.id, students: await getClassRoster(item.id, Number(sourceYearId)) }))),
    enabled: Boolean(sourceYearId) && sourceClassesQuery.isSuccess,
  })
  const activeGraduatingRosters = studentRosterQuery.data ?? []
  const activeGraduatingIds = new Set(activeGraduatingRosters.filter((roster) => roster.students.length > 0).map((roster) => roster.classId))
  const graduatingClasses = grade12Classes.filter((item) => activeGraduatingIds.has(item.id))
  const allGraduatingSelected = graduatingClasses.every((item) => selectedGraduatingIds.includes(item.id))

  const classMappings = useMemo(() => sourceClasses.filter((item) => !isGrade12(item)).flatMap((item) => {
      const grade = gradeInfo(item.grade)
      if (grade.rank == null) return []
      const destination = destinationClasses.find((candidate) => {
        const nextGrade = gradeInfo(candidate.grade)
        return nextGrade.rank === grade.rank! + 1
          && classStream(candidate, nextGrade.stream) === classStream(item, grade.stream)
          && sameSection(classSection(item, grade.stream), classSection(candidate, nextGrade.stream))
      })
      return destination ? [{ sourceClassId: item.id, destinationClassId: destination.id }] : []
    }), [sourceClasses, destinationClasses])

  const payload = useMemo(() => {
    return {
      sourceAcademicYearId: Number(sourceYearId),
      destinationAcademicYearId: Number(destinationYearId),
      classMappings,
      graduatingClassIds: selectedGraduatingIds,
      passedOutStudentIds: activeGraduatingRosters.filter((roster) => selectedGraduatingIds.includes(roster.classId)).flatMap((roster) => roster.students.map((row) => row.studentId)),
    }
  }, [classMappings, sourceYearId, destinationYearId, selectedGraduatingIds, activeGraduatingRosters])

  const previewMutation = useMutation({ mutationFn: () => previewPromotions(payload) })
  const confirmMutation = useMutation({
    mutationFn: () => confirmPromotions(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["discontinued"] }),
        queryClient.invalidateQueries({ queryKey: ["student-enrollments"] }),
        queryClient.invalidateQueries({ queryKey: ["classes"] }),
      ])
    },
  })
  const preview = confirmMutation.data ?? previewMutation.data
  const previewClassProgression = useMemo(() => {
    if (!preview) return []

    const rows = new Map<number, { sourceClassId: number; sourceGrade: string; sourceSection: string | null; destinationGrade: string | null; destinationSection: string | null }>()

    for (const student of preview.students) {
      if (student.decision === "GRADUATE" || student.decision === "EXCLUDED" || student.decision === "MANUAL_ASSIGNMENT_REQUIRED" || student.decision === "ALREADY_ENROLLED") continue
      if (!rows.has(student.sourceClassId)) {
        rows.set(student.sourceClassId, {
          sourceClassId: student.sourceClassId,
          sourceGrade: student.sourceGrade,
          sourceSection: student.sourceSection,
          destinationGrade: student.destinationGrade,
          destinationSection: student.destinationSection,
        })
      }
    }

    return Array.from(rows.values()).sort((a, b) => {
      const left = gradeInfo(a.sourceGrade).rank ?? Number.MAX_SAFE_INTEGER
      const right = gradeInfo(b.sourceGrade).rank ?? Number.MAX_SAFE_INTEGER
      return left - right
    })
  }, [preview])
  const incompleteGraduationSelection = graduatingClasses.length > 0 && !allGraduatingSelected
  const canPreview = Boolean(sourceYearId && destinationYearId && sourceYearId !== destinationYearId && sourceClassesQuery.isSuccess && destinationClassesQuery.isSuccess && studentRosterQuery.isSuccess && allGraduatingSelected && (graduatingClasses.length === 0 || graduationAcknowledged))

  function resetForYearChange(source: boolean, value: string) {
    if (source) {
      setSourceYearId(value)
      setSelectedGraduatingIds([])
      setGraduationAcknowledged(false)
    } else setDestinationYearId(value)
    previewMutation.reset()
    confirmMutation.reset()
  }

  return (
    <div>
      <PageHeader eyebrow="Promotions" title="Annual promotion" description="Select every Class 12 section that is passing out, then review the next-year class moves." />
      <Card>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Current academic year"><Select value={sourceYearId} onChange={(event) => resetForYearChange(true, event.target.value)}><option value="">Select current year</option>{(yearsQuery.data ?? []).map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</Select></Field>
          <Field label="New academic year"><Select value={destinationYearId} onChange={(event) => resetForYearChange(false, event.target.value)}><option value="">Select new year</option>{(yearsQuery.data ?? []).filter((year) => String(year.id) !== sourceYearId).map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</Select></Field>
        </div>
        {sourceYearId && !sourceClassesQuery.isLoading ? (
          <div className="mt-5">
            <h2 className="font-semibold text-slate-900">Class 12 pass-out classes</h2>
            <p className="mt-1 text-sm text-slate-600">Select every Class 12 class and related section</p>
            {studentRosterQuery.isLoading ? <p className="mt-3 text-sm text-slate-500">Checking active Class 12 enrollments...</p> : graduatingClasses.length === 0 ? <div className="mt-3"><Alert tone="info">No active Class 12 students were found for this academic year. Previously discontinued classes are excluded.</Alert></div> : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {graduatingClasses.map((item) => <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3"><input type="checkbox" checked={selectedGraduatingIds.includes(item.id)} onChange={(event) => {
                  setSelectedGraduatingIds((ids) => event.target.checked ? [...ids, item.id] : ids.filter((id) => id !== item.id))
                  setGraduationAcknowledged(false)
                  previewMutation.reset(); confirmMutation.reset()
                }} /><span className="font-medium">{classLabel(item.grade, item.section)}</span></label>)}
              </div>
            )}
            {incompleteGraduationSelection ? <div className="mt-3"><Alert tone="error">Please select pass out classes carefully. Every Class 12 class and section must be selected before promotion.</Alert></div> : null}
            {allGraduatingSelected && graduatingClasses.length > 0 ? <label className="mt-3 flex items-start gap-2 text-sm text-slate-700"><input className="mt-1" type="checkbox" checked={graduationAcknowledged} onChange={(event) => setGraduationAcknowledged(event.target.checked)} /><span>I have checked the pass-out classes carefully.</span></label> : null}
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" disabled={!canPreview || (graduatingClasses.length > 0 && !graduationAcknowledged) || previewMutation.isPending || studentRosterQuery.isError} onClick={() => previewMutation.mutate()}>{previewMutation.isPending ? "Preparing preview..." : "Preview promotion"}</Button>
          <Button type="button" variant="outline" disabled={!preview?.readyToConfirm || !allGraduatingSelected || (graduatingClasses.length > 0 && !graduationAcknowledged) || confirmMutation.isPending} onClick={() => {
            if (window.confirm("Promote students to the selected academic year? This will create enrollment records and pass out the selected Class 12 students.")) confirmMutation.mutate()
          }}>{confirmMutation.isPending ? "Promoting..." : "Promote"}</Button>
        </div>
      </Card>
      {studentRosterQuery.error instanceof Error ? <div className="mt-4"><Alert tone="error">Unable to load the Class 12 rosters: {studentRosterQuery.error.message}</Alert></div> : null}
      {previewMutation.error instanceof Error ? <div className="mt-4"><Alert tone="error">{previewMutation.error.message}</Alert></div> : null}
      {confirmMutation.error instanceof Error ? <div className="mt-4"><Alert tone="error">{confirmMutation.error.message}</Alert></div> : null}
      {confirmMutation.data ? <div className="mt-4"><Alert tone="success">Promotion completed. Graduated students are available on the Pass out page.</Alert></div> : null}
      {preview ? <div className="mt-6 space-y-4">
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6"><Summary label="Source students" value={preview.totalSourceStudents} /><Summary label="To promote" value={preview.toPromote} /><Summary label="To pass out" value={preview.toGraduate} /><Summary label="Excluded" value={preview.excluded} /><Summary label="Manual assignment needed" value={preview.manualAssignmentRequired} /><Summary label="Already enrolled" value={preview.alreadyEnrolled} /></div>
        {destinationYearId ? <Card className="p-4"><h2 className="mb-3 font-semibold text-slate-900">Class progression to {(yearsQuery.data ?? []).find((year) => String(year.id) === destinationYearId)?.name ?? "new academic year"}</h2>{sourceClasses.length === 0 ? (
          <p className="text-sm text-amber-800">No active classes are available in the selected source year. Add classes to the current year before previewing promotion.</p>
        ) : <Table><THead><Th>Current class</Th><Th>Next-year class</Th></THead><TBody>{sourceClasses.filter((item) => !isGrade12(item)).map((item) => {
          const backendRow = previewClassProgression.find((row) => row.sourceClassId === item.id)
          const fallback = inferNextGradeForDisplay(item.grade, item.section)
          const destination = backendRow ? {
            grade: backendRow.destinationGrade ?? fallback?.grade ?? item.grade,
            section: backendRow.destinationSection ?? fallback?.section ?? null,
          } : fallback
          return <tr key={item.id}><Td>{classLabel(item.grade, item.section)}</Td><Td>{destination ? classLabel(destination.grade, destination.section) : "—"}</Td></tr>
        })}</TBody></Table>}</Card> : null}
        {preview.totalSourceStudents === 0 ? <EmptyState title="No students in this preview">Choose another source year or add enrollments first.</EmptyState> : null}
      </div> : null}
    </div>
  )
}

function Summary({ label, value }: { label: string; value: number }) {
  return <Card className="p-4"><p className="text-xs uppercase tracking-[0.16em] text-slate-500">{label}</p><p className="mt-2 text-xl font-semibold">{value}</p></Card>
}
