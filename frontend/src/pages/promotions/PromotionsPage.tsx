import { useEffect, useMemo, useState, useRef } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field, Input, Select } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { confirmPromotions, createClass, getClassRoster, listClasses, listYears, previewPromotions, type PromotionPreview, type SchoolClass } from "@/lib/api"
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

function classStream(item: SchoolClass, stream: string) {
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
  const [classMappings, setClassMappings] = useState<Record<number, number>>({})
  const [mappingError, setMappingError] = useState<string | null>(null)
  const [creatingClassSourceId, setCreatingClassSourceId] = useState<number | null>(null)
  const [newClassGrade, setNewClassGrade] = useState("")
  const [newClassSection, setNewClassSection] = useState("")
  const [selectDisplayValues, setSelectDisplayValues] = useState<Record<number, string>>({})
  const createTargetRef = useRef<number | null>(null)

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

  // Auto-fill default mappings for unmapped source classes when classes change.
  // Infers the next class for each source class and auto-creates it in the
  // destination year when it doesn't exist yet, then pre-selects it.
  useEffect(() => {
    if (sourceYearId === "" || destinationYearId === "") {
      setClassMappings({})
      setSelectDisplayValues({})
      setMappingError(null)
      setCreatingClassSourceId(null)
      return
    }

    const defaults: Record<number, number> = { ...classMappings }
    const toCreate: Array<{ sourceId: number; grade: string; section: string | null }> = []

    for (const source of sourceClasses) {
      if (isGrade12(source)) continue
      if (defaults[source.id] !== undefined) continue

      const inferred = inferNextGradeForDisplay(source.grade, source.section)
      if (!inferred) continue

      const match = destinationClasses.find((c) => {
        const dstGrade = gradeInfo(c.grade)
        return (
          dstGrade.rank === gradeInfo(inferred.grade).rank &&
          classStream(c, dstGrade.stream) === classStream({ grade: inferred.grade, section: inferred.section } as SchoolClass, gradeInfo(inferred.grade).stream) &&
          sameSection(inferred.section, c.section)
        )
      })

      if (match) {
        defaults[source.id] = match.id
      } else {
        toCreate.push({ sourceId: source.id, grade: inferred.grade, section: inferred.section })
      }
    }

    if (Object.keys(defaults).length > 0) {
      setClassMappings(defaults)
    }

    // Auto-create inferred classes that don't exist yet in the destination year.
    if (toCreate.length > 0 && !creatingClassSourceId) {
      ;(async () => {
        await Promise.allSettled(
          toCreate.map(async ({ sourceId, grade, section }) => {
            try {
              const newClass = await createClassMutation.mutateAsync({
                grade,
                section: section || undefined,
                yearId: Number(destinationYearId),
              })
              setClassMappings((prev) => ({ ...prev, [sourceId]: newClass.id }))
              setSelectDisplayValues((prev) => {
                const next = { ...prev }
                delete next[sourceId]
                return next
              })
            } catch {
              // Creation may fail if the class already exists; leave unmapped.
            }
          })
        )
        void queryClient.invalidateQueries({ queryKey: ["classes", destinationYearId] })
      })()
    }

    setMappingError(null)
  }, [sourceYearId, destinationYearId, sourceClasses, destinationClasses])

  const nonGraduatingSourceClasses = useMemo(() =>
    sourceClasses.filter((item) => !isGrade12(item)), [sourceClasses])

  const duplicateDestinationIds = useMemo(() => {
    const ids = Object.values(classMappings)
    const seen = new Set<number>()
    const dupes = new Set<number>()
    for (const id of ids) {
      if (seen.has(id)) dupes.add(id)
      seen.add(id)
    }
    return dupes
  }, [classMappings])

  const payload = useMemo(() => {
    return {
      sourceAcademicYearId: Number(sourceYearId),
      destinationAcademicYearId: Number(destinationYearId),
      classMappings: Object.entries(classMappings).map(([sourceClassId, destinationClassId]) => ({
        sourceClassId: Number(sourceClassId),
        destinationClassId,
      })),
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
  const createClassMutation = useMutation({
    mutationFn: ({ grade, section, yearId }: { grade: string; section: string | undefined; yearId: number }) =>
      createClass({ grade, section, academicYearId: yearId }),
    onSuccess: (newClass) => {
      const targetId = createTargetRef.current
      createTargetRef.current = null
      if (targetId != null) {
        setClassMappings(prev => ({ ...prev, [targetId]: newClass.id }))
        setSelectDisplayValues(prev => { const next = { ...prev }; delete next[targetId]; return next })
      }
      setCreatingClassSourceId(null)
      setNewClassGrade("")
      setNewClassSection("")
      void queryClient.invalidateQueries({ queryKey: ["classes", destinationYearId] })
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
  const mappingsValid = duplicateDestinationIds.size === 0
  const canPreview = Boolean(
    sourceYearId && destinationYearId && sourceYearId !== destinationYearId
    && sourceClassesQuery.isSuccess && destinationClassesQuery.isSuccess
    && studentRosterQuery.isSuccess && allGraduatingSelected
    && (graduatingClasses.length === 0 || graduationAcknowledged)
    && mappingsValid
  )

  function resetForYearChange(source: boolean, value: string) {
    if (source) {
      setSourceYearId(value)
      setSelectedGraduatingIds([])
      setGraduationAcknowledged(false)
    } else setDestinationYearId(value)
    setClassMappings({})
    setSelectDisplayValues({})
    setMappingError(null)
    setCreatingClassSourceId(null)
    previewMutation.reset()
    confirmMutation.reset()
  }

  function handleSelectChange(sourceClassId: number, event: React.ChangeEvent<HTMLSelectElement>) {
    const val = event.target.value
    setMappingError(null)
    if (val === "create-new") {
      setCreatingClassSourceId(sourceClassId)
      createTargetRef.current = sourceClassId
      const current = classMappings[sourceClassId]
      setSelectDisplayValues(prev => ({ ...prev, [sourceClassId]: current != null ? String(current) : "" }))
      return
    }
    setCreatingClassSourceId(null)
    setSelectDisplayValues(prev => { const next = { ...prev }; delete next[sourceClassId]; return next })
    if (val === "") {
      setClassMappings(prev => { const next = { ...prev }; delete next[sourceClassId]; return next })
    } else {
      setClassMappings(prev => ({ ...prev, [sourceClassId]: Number(val) }))
    }
  }

  function handleCreateClass() {
    if (!newClassGrade.trim() || !destinationYearId) return
    createTargetRef.current = creatingClassSourceId
    createClassMutation.mutate({
      grade: newClassGrade.trim(),
      section: newClassSection.trim() || undefined,
      yearId: Number(destinationYearId),
    })
  }

  function handleCancelCreate() {
    setCreatingClassSourceId(null)
    setNewClassGrade("")
    setNewClassSection("")
    createTargetRef.current = null
    if (creatingClassSourceId != null) {
      setSelectDisplayValues(prev => { const next = { ...prev }; delete next[creatingClassSourceId]; return next })
    }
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

        {destinationYearId && sourceClasses.length > 0 ? (
          <div className="mt-5">
            <h2 className="font-semibold text-slate-900">Destination class mapping</h2>
            <p className="mt-1 text-sm text-slate-600">Choose the next-year class for each source class. The suggested class is pre-selected; change it if needed.</p>
            {mappingError ? <div className="mt-2"><Alert tone="error">{mappingError}</Alert></div> : null}
            {!mappingsValid && nonGraduatingSourceClasses.length > 0 ? (
              <div className="mt-2"><Alert tone="error">Each destination class can only be used by one source class. Duplicate: {[...duplicateDestinationIds].join(", ")}.</Alert></div>
            ) : null}
            <Table>
              <THead>
                <Th>Current class</Th>
                <Th>Next-year class</Th>
              </THead>
              <TBody>
                {nonGraduatingSourceClasses.map((item) => {
                  const currentDestId = classMappings[item.id]
                  const selectValue = selectDisplayValues[item.id] ?? (currentDestId != null ? String(currentDestId) : "")
                  return (
                    <tr key={item.id}>
                      <Td className="font-medium text-slate-900">{classLabel(item.grade, item.section)}</Td>
                      <Td>
                        <Select
                          value={selectValue}
                          onChange={(event) => handleSelectChange(item.id, event)}
                          disabled={creatingClassSourceId != null && creatingClassSourceId !== item.id}
                        >
                          <option value="">Select destination class</option>
                          {destinationClasses.map(dest => (
                            <option key={dest.id} value={dest.id}>{classLabel(dest.grade, dest.section)}</option>
                          ))}
                          <option value="create-new">Create new class…</option>
                        </Select>
                        {creatingClassSourceId === item.id && (
                          <div className="mt-2 space-y-2 pt-2 border-t border-slate-100">
                            <Field label="Grade">
                              <Input value={newClassGrade} onChange={(event) => setNewClassGrade(event.target.value)} placeholder="e.g. LKG" required />
                            </Field>
                            <Field label="Section" hint="Optional">
                              <Input value={newClassSection} onChange={(event) => setNewClassSection(event.target.value)} placeholder="e.g. A" />
                            </Field>
                            <div className="flex gap-2">
                              <Button type="button" disabled={createClassMutation.isPending || !newClassGrade.trim()} onClick={handleCreateClass}>
                                {createClassMutation.isPending ? "Creating..." : "Create class"}
                              </Button>
                              <Button type="button" variant="outline" onClick={handleCancelCreate}>Cancel</Button>
                            </div>
                            {createClassMutation.error instanceof Error ? <div className="mt-1"><Alert tone="error">{createClassMutation.error.message}</Alert></div> : null}
                          </div>
                        )}
                      </Td>
                    </tr>
                  )
                })}
              </TBody>
            </Table>
          </div>
        ) : null}
      </Card>
      {studentRosterQuery.error instanceof Error ? <div className="mt-4"><Alert tone="error">Unable to load the Class 12 rosters: {studentRosterQuery.error.message}</Alert></div> : null}
      {previewMutation.error instanceof Error ? <div className="mt-4"><Alert tone="error">{previewMutation.error.message}</Alert></div> : null}
      {confirmMutation.error instanceof Error ? <div className="mt-4"><Alert tone="error">{confirmMutation.error.message}</Alert></div> : null}
      {confirmMutation.data ? <div className="mt-4"><Alert tone="success">Promotion completed. Graduated students are available on the Pass out page.</Alert></div> : null}
      {preview ? <div className="mt-6 space-y-4">
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6"><Summary label="Source students" value={preview.totalSourceStudents} /><Summary label="To promote" value={preview.toPromote} /><Summary label="To pass out" value={preview.toGraduate} /><Summary label="Excluded" value={preview.excluded} /><Summary label="Manual assignment needed" value={preview.manualAssignmentRequired} /><Summary label="Already enrolled" value={preview.alreadyEnrolled} /></div>
        {destinationYearId ? <Card className="p-4"><h2 className="mb-3 font-semibold text-slate-900">Confirmed class progression to {(yearsQuery.data ?? []).find((year) => String(year.id) === destinationYearId)?.name ?? "new academic year"}</h2>{sourceClasses.length === 0 ? (
          <p className="text-sm text-amber-800">No active classes are available in the selected source year. Add classes to the current year before previewing promotion.</p>
        ) : <Table><THead><Th>Current class</Th><Th>Next-year class</Th></THead><TBody>{previewClassProgression.map((row) => {
          return <tr key={row.sourceClassId}><Td>{classLabel(row.sourceGrade, row.sourceSection)}</Td><Td>{row.destinationGrade ? classLabel(row.destinationGrade, row.destinationSection) : "—"}</Td></tr>
        })}</TBody></Table>}</Card> : null}
        {preview.totalSourceStudents === 0 ? <EmptyState title="No students in this preview">Choose another source year or add enrollments first.</EmptyState> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={!canPreview || (graduatingClasses.length > 0 && !graduationAcknowledged) || previewMutation.isPending || studentRosterQuery.isError} onClick={() => {
            setMappingError(null)
            if (!mappingsValid) {
              setMappingError("Each destination class can only be used by one source class. Please fix duplicate mappings before previewing.")
              return
            }
            previewMutation.mutate()
          }}>{previewMutation.isPending ? "Preparing preview..." : "Preview promotion"}</Button>
          <Button type="button" disabled={!(preview as PromotionPreview | undefined)?.readyToConfirm || !allGraduatingSelected || (graduatingClasses.length > 0 && !graduationAcknowledged) || confirmMutation.isPending} onClick={() => {
            if (window.confirm("Promote students to the selected academic year? This will create enrollment records and pass out the selected Class 12 students.")) confirmMutation.mutate()
          }}>{confirmMutation.isPending ? "Promoting..." : "Promote"}</Button>
        </div>
      </div> : null}
      {!preview && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" disabled={!canPreview || (graduatingClasses.length > 0 && !graduationAcknowledged) || previewMutation.isPending || studentRosterQuery.isError} onClick={() => {
            setMappingError(null)
            if (!mappingsValid) {
              setMappingError("Each destination class can only be used by one source class. Please fix duplicate mappings before previewing.")
              return
            }
            previewMutation.mutate()
          }}>{previewMutation.isPending ? "Preparing preview..." : "Preview promotion"}</Button>
          <Button type="button" disabled={!(preview as PromotionPreview | undefined)?.readyToConfirm || !allGraduatingSelected || (graduatingClasses.length > 0 && !graduationAcknowledged) || confirmMutation.isPending} onClick={() => {
            if (window.confirm("Promote students to the selected academic year? This will create enrollment records and pass out the selected Class 12 students.")) confirmMutation.mutate()
          }}>{confirmMutation.isPending ? "Promoting..." : "Promote"}</Button>
        </div>
      )}
    </div>
  )
}

function Summary({ label, value }: { label: string; value: number }) {
  return <Card className="p-4"><p className="text-xs uppercase tracking-[0.16em] text-slate-500">{label}</p><p className="mt-2 text-xl font-semibold">{value}</p></Card>
}
