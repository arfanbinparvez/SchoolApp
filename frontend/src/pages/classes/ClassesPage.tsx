import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarDays, Pencil, Plus, Trash2, X } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DateInput, Field, Input } from "@/components/ui/input"
import { createYear, deleteYear, listYears, makeYearCurrent, updateYear } from "@/lib/api"
import { asBool, formatDate } from "@/lib/format"

export function ClassesPage() {
  const queryClient = useQueryClient()
  const [editingYearId, setEditingYearId] = useState<number | null>(null)
  const [yearName, setYearName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const currentYear = (yearsQuery.data ?? []).find((year) => asBool(year.isCurrent, year.current))

  const refreshYears = () => void queryClient.invalidateQueries({ queryKey: ["years"] })
  const saveYearMutation = useMutation({
    mutationFn: () => {
      const payload = { name: yearName.trim(), startDate, endDate }
      return editingYearId === null ? createYear(payload) : updateYear(editingYearId, payload)
    },
    onSuccess: () => {
      setEditingYearId(null)
      setYearName("")
      setStartDate("")
      setEndDate("")
      refreshYears()
    },
  })
  const setCurrentMutation = useMutation({ mutationFn: makeYearCurrent, onSuccess: refreshYears })
  const deleteYearMutation = useMutation({ mutationFn: deleteYear, onSuccess: refreshYears })

  const beginYearEdit = (year: NonNullable<typeof yearsQuery.data>[number]) => {
    setEditingYearId(year.id)
    setYearName(year.name)
    setStartDate(year.startDate)
    setEndDate(year.endDate)
    saveYearMutation.reset()
  }
  const cancelYearEdit = () => {
    setEditingYearId(null)
    setYearName("")
    setStartDate("")
    setEndDate("")
    saveYearMutation.reset()
  }

  return (
    <div>
      <PageHeader
        title="Academic year"
        description={currentYear ? `${currentYear.name} · current academic year` : "Manage academic years"}
        actions={
          null
        }
      />

      <section className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <CalendarDays aria-hidden className="h-4 w-4 text-teal-700" />
          <h2 className="text-[15px] font-semibold text-slate-900">Academic years</h2>
        </div>
        <form
          className="mt-3 grid gap-3 md:grid-cols-[1.2fr_1fr_1fr_auto_auto] md:items-end"
          onSubmit={(event) => {
            event.preventDefault()
            if (endDate <= startDate) {
              saveYearMutation.reset()
              return
            }
            saveYearMutation.mutate()
          }}
        >
          <Field label="Name" htmlFor="academic-year-name">
            <Input id="academic-year-name" value={yearName} onChange={(event) => setYearName(event.target.value)} placeholder="2026–2027" required />
          </Field>
          <Field label="Start date" htmlFor="academic-year-start">
            <DateInput id="academic-year-start" value={startDate} onChange={setStartDate} required />
          </Field>
          <Field label="End date" htmlFor="academic-year-end">
            <DateInput id="academic-year-end" value={endDate} onChange={setEndDate} required />
          </Field>
          <Button type="submit" disabled={saveYearMutation.isPending || !yearName.trim() || !startDate || !endDate || endDate <= startDate}>
            <Plus aria-hidden className="h-4 w-4" />
            {saveYearMutation.isPending ? "Saving..." : editingYearId === null ? "Add year" : "Save year"}
          </Button>
          {editingYearId !== null ? <Button type="button" variant="outline" onClick={cancelYearEdit}><X aria-hidden className="h-4 w-4" />Cancel</Button> : null}
        </form>
        {saveYearMutation.error instanceof Error ? <div className="mt-3"><Alert tone="error">{saveYearMutation.error.message}</Alert></div> : null}
        {setCurrentMutation.error instanceof Error ? <div className="mt-3"><Alert tone="error">{setCurrentMutation.error.message}</Alert></div> : null}
        {deleteYearMutation.error instanceof Error ? <div className="mt-3"><Alert tone="error">{deleteYearMutation.error.message}</Alert></div> : null}
        {yearsQuery.isLoading ? <div className="mt-3"><LoadingState label="Loading academic years..." /></div> : null}
        {yearsQuery.error instanceof Error ? <div className="mt-3"><Alert tone="error">{yearsQuery.error.message}</Alert></div> : null}
        {(yearsQuery.data ?? []).length > 0 ? (
          <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-100">
            {(yearsQuery.data ?? []).map((year) => {
              const isCurrent = asBool(year.isCurrent, year.current)
              return (
                <div key={year.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                  <div>
                    <p className="text-[13px] font-medium text-slate-900">{year.name}{isCurrent ? <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] text-teal-800">Current</span> : null}</p>
                    <p className="mt-0.5 text-[12px] text-slate-500">{formatDate(year.startDate)} – {formatDate(year.endDate)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!isCurrent ? <Button size="sm" variant="outline" onClick={() => { setCurrentMutation.reset(); setCurrentMutation.mutate(year.id) }} disabled={setCurrentMutation.isPending}>Make current</Button> : null}
                    <Button size="icon" variant="ghost" aria-label={`Edit ${year.name}`} title="Edit academic year" onClick={() => beginYearEdit(year)}><Pencil aria-hidden className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label={`Delete ${year.name}`} title="Delete academic year" disabled={isCurrent || deleteYearMutation.isPending} onClick={() => {
                      if (!window.confirm(`Delete academic year “${year.name}”? This is only allowed when it has no student enrollments.`)) return
                      deleteYearMutation.reset()
                      deleteYearMutation.mutate(year.id)
                    }}><Trash2 aria-hidden className="h-4 w-4 text-rose-600" /></Button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}
        <p className="mt-2 text-[11px] text-slate-500">Year names must be unique and date ranges cannot overlap. Years with enrollments cannot be deleted.</p>
      </section>
    </div>
  )
}
