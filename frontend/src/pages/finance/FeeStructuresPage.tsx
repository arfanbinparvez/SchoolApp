import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, History, Pencil, Plus } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { DateInput, Field, Input, Select } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { SidePanel } from "@/components/ui/side-panel"
import {
  applyFeeToClasses,
  createFeeStructure,
  getFeeStructureHistory,
  listClasses,
  listFeeKinds,
  listFeeStructures,
  listYears,
  updateFeeStructure,
} from "@/lib/api"
import { asBool, classTitle, formatCurrency, formatDate, todayIso } from "@/lib/format"

type FeeStructure = {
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

export function FeeStructuresPage() {
  const queryClient = useQueryClient()
  const [selectedYearId, setSelectedYearId] = useState<string>("")
  const [selectedClassId, setSelectedClassId] = useState<string>("")
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [showApplyForm, setShowApplyForm] = useState(false)
  const [showHistoryPanel, setShowHistoryPanel] = useState(false)
  const [historyFeeStructureId, setHistoryFeeStructureId] = useState<number | null>(null)

  // Create form state
  const [createClassId, setCreateClassId] = useState("")
  const [createFeeKindId, setCreateFeeKindId] = useState("")
  const [createAmount, setCreateAmount] = useState("")

  // Apply form state
  const [applyFeeKindId, setApplyFeeKindId] = useState("")
  const [applyAmount, setApplyAmount] = useState("")
  const [applyToAllClasses, setApplyToAllClasses] = useState(true)
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([])

  // Edit form state
  const [editingId, setEditingId] = useState<number | null>(null)
  const [savedRowId, setSavedRowId] = useState<number | null>(null)
  const [editAmount, setEditAmount] = useState("")
  const [editEffectiveDate, setEditEffectiveDate] = useState("")
  const [editRemarks, setEditRemarks] = useState("")
  const [editErrors, setEditErrors] = useState<{
    amount?: boolean
    effectiveDate?: boolean
    remarks?: boolean
  }>({})

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const currentYear = (yearsQuery.data ?? []).find((year) => asBool(year.isCurrent, year.current))
  const validRequestedYear = (yearsQuery.data ?? []).some((year) => String(year.id) === selectedYearId)
  const actualYearId = validRequestedYear ? selectedYearId : String(currentYear?.id ?? yearsQuery.data?.[0]?.id ?? "")

  const classesQuery = useQuery({
    queryKey: ["classes", actualYearId],
    queryFn: () => listClasses(Number(actualYearId)),
    enabled: Boolean(actualYearId),
  })

  const feeKindsQuery = useQuery({ queryKey: ["fee-kinds"], queryFn: listFeeKinds })

  const feeStructuresQuery = useQuery({
    queryKey: ["fee-structures", actualYearId, selectedClassId],
    queryFn: () => listFeeStructures(
      Number(actualYearId) || undefined,
      Number(selectedClassId) || undefined,
    ),
    enabled: Boolean(actualYearId),
  })

  const historyQuery = useQuery({
    queryKey: ["fee-structure-history", historyFeeStructureId],
    queryFn: () => getFeeStructureHistory(historyFeeStructureId!),
    enabled: historyFeeStructureId !== null,
  })

  const refreshFeeStructures = () => void queryClient.invalidateQueries({ queryKey: ["fee-structures"] })

  const createMutation = useMutation({
    mutationFn: () =>
      createFeeStructure({
        classId: Number(createClassId),
        academicYearId: Number(actualYearId),
        feeKindId: Number(createFeeKindId),
        amount: Number(createAmount),
      }),
    onSuccess: () => {
      setShowCreateForm(false)
      setCreateClassId("")
      setCreateFeeKindId("")
      setCreateAmount("")
      refreshFeeStructures()
    },
  })

  const applyMutation = useMutation({
    mutationFn: () =>
      applyFeeToClasses({
        academicYearId: Number(actualYearId),
        feeKindId: Number(applyFeeKindId),
        amount: Number(applyAmount),
        applyToAllClasses,
        classIds: applyToAllClasses ? undefined : selectedClassIds,
      }),
    onSuccess: () => {
      setShowApplyForm(false)
      setApplyFeeKindId("")
      setApplyAmount("")
      setApplyToAllClasses(true)
      setSelectedClassIds([])
      refreshFeeStructures()
    },
  })

  const updateMutation = useMutation({
    mutationFn: () =>
      updateFeeStructure(editingId!, {
        amount: Number(editAmount),
        effectiveDate: editEffectiveDate,
        remarks: editRemarks,
      }),
    onSuccess: () => {
      setSavedRowId(editingId)
      setEditAmount("")
      setEditEffectiveDate("")
      setEditRemarks("")
      refreshFeeStructures()
      // Keep the inline "Saved" confirmation visible briefly, then close the edit form.
      setTimeout(() => {
        setEditingId(null)
        setSavedRowId(null)
      }, 1500)
    },
  })

  const beginEdit = (feeStructure: FeeStructure) => {
    setEditingId(feeStructure.id)
    setEditAmount(String(feeStructure.amount))
    setEditEffectiveDate(todayIso())
    setEditRemarks("")
    setEditErrors({})
    updateMutation.reset()
  }

  const cancelEdit = () => {
    setEditingId(null)
    setSavedRowId(null)
    setEditAmount("")
    setEditEffectiveDate("")
    setEditRemarks("")
    setEditErrors({})
    updateMutation.reset()
  }

  const showHistory = (feeStructureId: number) => {
    setHistoryFeeStructureId(feeStructureId)
    setShowHistoryPanel(true)
  }

  const toggleClassSelection = (classId: number) => {
    setSelectedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId],
    )
  }

  const feeStructures = feeStructuresQuery.data ?? []
  const classes = classesQuery.data ?? []
  const feeKinds = feeKindsQuery.data ?? []

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title="Fee structures"
        description="Set class-wise tuition fees and assign them to students. Changes are tracked with history."
      />

      <Card className="mb-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Academic year">
            <select
              value={actualYearId}
              onChange={(event) => setSelectedYearId(event.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[13px] text-slate-900 shadow-xs outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              disabled={yearsQuery.isLoading}
            >
              {(yearsQuery.data ?? []).map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                  {asBool(year.isCurrent, year.current) ? " (Current)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Filter by class (optional)">
            <select
              value={selectedClassId}
              onChange={(event) => setSelectedClassId(event.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[13px] text-slate-900 shadow-xs outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              disabled={classesQuery.isLoading}
            >
              <option value="">All classes</option>
              {classes.map((schoolClass) => (
                <option key={schoolClass.id} value={schoolClass.id}>
                  {classTitle(schoolClass.grade, schoolClass.section)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setShowCreateForm(!showCreateForm)}>
            <Plus aria-hidden className="h-4 w-4" />
            {showCreateForm ? "Hide" : "Add fee structure"}
          </Button>
          <Button variant="outline" onClick={() => setShowApplyForm(!showApplyForm)}>
            <Plus aria-hidden className="h-4 w-4" />
            {showApplyForm ? "Hide" : "Apply to multiple classes"}
          </Button>
        </div>
      </Card>

      {showCreateForm && (
        <Card className="mb-5">
          <h3 className="text-lg font-semibold">Add fee structure</h3>
          <form
            className="mt-4 grid gap-3 md:grid-cols-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!createClassId || !createFeeKindId || !createAmount) {
                createMutation.reset()
                return
              }
              createMutation.mutate()
            }}
          >
            <Field label="Class">
              <Select value={createClassId} onChange={(event) => setCreateClassId(event.target.value)} required>
                <option value="">Select class</option>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>
                    {classTitle(schoolClass.grade, schoolClass.section)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Fee type">
              <Select value={createFeeKindId} onChange={(event) => setCreateFeeKindId(event.target.value)} required>
                <option value="">Select fee type</option>
                {feeKinds.map((kind) => (
                  <option key={kind.id} value={kind.id}>
                    {kind.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Amount">
              <Input
                type="number"
                min="0"
                step="0.01"
                value={createAmount}
                onChange={(event) => setCreateAmount(event.target.value)}
                placeholder="0.00"
                required
              />
            </Field>
            <div className="flex items-end">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Adding..." : "Add"}
              </Button>
            </div>
          </form>
          {createMutation.error instanceof Error ? (
            <div className="mt-3">
              <Alert tone="error">{createMutation.error.message}</Alert>
            </div>
          ) : null}
        </Card>
      )}

      {showApplyForm && (
        <Card className="mb-5">
          <h3 className="text-lg font-semibold">Apply fee to multiple classes</h3>
          <form
            className="mt-4 grid gap-3 md:grid-cols-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!applyFeeKindId || !applyAmount || (!applyToAllClasses && selectedClassIds.length === 0)) {
                applyMutation.reset()
                return
              }
              applyMutation.mutate()
            }}
          >
            <Field label="Fee type">
              <Select value={applyFeeKindId} onChange={(event) => setApplyFeeKindId(event.target.value)} required>
                <option value="">Select fee type</option>
                {feeKinds.map((kind) => (
                  <option key={kind.id} value={kind.id}>
                    {kind.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Amount">
              <Input
                type="number"
                min="0"
                step="0.01"
                value={applyAmount}
                onChange={(event) => setApplyAmount(event.target.value)}
                placeholder="0.00"
                required
              />
            </Field>
            <div className="md:col-span-2">
              <label className="mb-2 block text-[13px] font-medium text-slate-700">Apply to</label>
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[13px] text-slate-700">
                  <input
                    type="radio"
                    checked={applyToAllClasses}
                    onChange={() => setApplyToAllClasses(true)}
                    className="h-4 w-4 border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  All active classes
                </label>
                <label className="flex items-center gap-2 text-[13px] text-slate-700">
                  <input
                    type="radio"
                    checked={!applyToAllClasses}
                    onChange={() => setApplyToAllClasses(false)}
                    className="h-4 w-4 border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  Selected classes
                </label>
                {!applyToAllClasses && (
                  <div className="ml-6 mt-2 grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-2">
                    {classes.map((schoolClass) => (
                      <label key={schoolClass.id} className="flex items-center gap-2 text-[12px] text-slate-700">
                        <input
                          type="checkbox"
                          checked={selectedClassIds.includes(schoolClass.id)}
                          onChange={() => toggleClassSelection(schoolClass.id)}
                          className="h-3.5 w-3.5 border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        {classTitle(schoolClass.grade, schoolClass.section)}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="md:col-span-4">
              <Button type="submit" disabled={applyMutation.isPending}>
                {applyMutation.isPending ? "Applying..." : "Apply"}
              </Button>
            </div>
          </form>
          {applyMutation.error instanceof Error ? (
            <div className="mt-3">
              <Alert tone="error">{applyMutation.error.message}</Alert>
            </div>
          ) : null}
          {applyMutation.data ? (
            <div className="mt-3">
              <Alert tone="success">
                Applied to {applyMutation.data.createdCount} classes
                {applyMutation.data.skippedCount > 0 ? " (skipped " + applyMutation.data.skippedCount + ")" : ""}
              </Alert>
            </div>
          ) : null}
        </Card>
      )}

      {feeStructuresQuery.isLoading ? <LoadingState label="Loading fee structures..." /> : null}
      {feeStructuresQuery.error instanceof Error ? <Alert tone="error">{feeStructuresQuery.error.message}</Alert> : null}

      {!feeStructuresQuery.isLoading && !feeStructuresQuery.error && feeStructures.length === 0 ? (
        <EmptyState title="No fee structures yet">
          Add fee structures to define fees for each class and fee type.
        </EmptyState>
      ) : null}

      {feeStructures.length > 0 ? (
        <Table
          footer={
            <p className="tnum text-[12px] text-slate-500">
              {feeStructures.length} {feeStructures.length === 1 ? "fee structure" : "fee structures"}
            </p>
          }
        >
          <THead>
            <Th>Class</Th>
            <Th>Fee type</Th>
            <Th>Amount</Th>
            <Th className="w-40">
              <span className="sr-only">Actions</span>
            </Th>
          </THead>
          <TBody>
            {feeStructures.map((feeStructure) => (
              <tr key={feeStructure.id} className="group hover:bg-slate-50/80">
                <Td>
                  <span className="font-medium text-slate-900">
                    {classTitle(feeStructure.grade, feeStructure.section)}
                  </span>
                </Td>
                <Td>
                  <div>
                    <p className="font-medium text-slate-900">{feeStructure.feeKindName}</p>
                    <p className="text-[12px] text-slate-500">{feeStructure.academicYearName}</p>
                  </div>
                </Td>
                <Td>
                  {editingId === feeStructure.id ? (
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-500">Amount <span className="text-red-500">*</span></span>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editAmount}
                        onChange={(event) => setEditAmount(event.target.value)}
                        className="w-24"
                        autoFocus
                      />
                      {editErrors.amount && (
                        <p className="text-[10px] text-red-600">Amount is required</p>
                      )}
                      <span className="text-[10px] text-slate-500">Effective date <span className="text-red-500">*</span></span>
                      <DateInput value={editEffectiveDate} onChange={setEditEffectiveDate} />
                      {editErrors.effectiveDate && (
                        <p className="text-[10px] text-red-600">Effective date is required</p>
                      )}
                      <span className="text-[10px] text-slate-500">Remarks <span className="text-red-500">*</span></span>
                      <Input
                        value={editRemarks}
                        onChange={(event) => setEditRemarks(event.target.value)}
                        placeholder="Reason for change"
                        className="w-32"
                      />
                      {editErrors.remarks && (
                        <p className="text-[10px] text-red-600">Remarks are required</p>
                      )}
                    </div>
                  ) : (
                    <span className="tnum font-medium text-slate-900">{formatCurrency(feeStructure.amount)}</span>
                  )}
                </Td>
                <Td className="text-right">
                  <div className="flex items-end gap-1">
                    {editingId === feeStructure.id ? (
                      savedRowId === feeStructure.id ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-100">
                          <Check className="h-3 w-3" /> Saved
                        </span>
                      ) : (
                          <>
                            <Button
                              size="sm"
                              onClick={() => {
                                const nextErrors: {
                                  amount?: boolean
                                  effectiveDate?: boolean
                                  remarks?: boolean
                                } = {}
                                if (!editAmount) nextErrors.amount = true
                                if (!editEffectiveDate) nextErrors.effectiveDate = true
                                if (!editRemarks || !editRemarks.trim()) nextErrors.remarks = true
                                setEditErrors(nextErrors)
                                if (Object.keys(nextErrors).length > 0) {
                                  updateMutation.reset()
                                  return
                                }
                                updateMutation.mutate()
                              }}
                              disabled={updateMutation.isPending}
                            >
                              {updateMutation.isPending ? "Saving..." : "Save"}
                            </Button>
                          <Button size="sm" variant="outline" onClick={cancelEdit}>
                            Cancel
                          </Button>
                        </>
                      )
                    ) : (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="View history"
                          title="View change history"
                          onClick={() => showHistory(feeStructure.id)}
                        >
                          <History aria-hidden className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Edit fee structure"
                          title="Edit fee structure"
                          onClick={() => beginEdit(feeStructure)}
                        >
                          <Pencil aria-hidden className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </TBody>
        </Table>
      ) : null}

      <SidePanel
        open={showHistoryPanel}
        onClose={() => {
          setShowHistoryPanel(false)
          setHistoryFeeStructureId(null)
        }}
        title="Fee structure history"
      >
        {historyQuery.isLoading ? <LoadingState label="Loading history..." /> : null}
        {historyQuery.error instanceof Error ? <Alert tone="error">{historyQuery.error.message}</Alert> : null}
        {historyQuery.data && historyQuery.data.length > 0 ? (
          <div className="space-y-3">
            {historyQuery.data.map((entry) => (
              <Card key={entry.id}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {formatCurrency(entry.oldAmount)} → {formatCurrency(entry.newAmount)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Effective: {formatDate(entry.effectiveDate)}</p>
                    <p className="mt-0.5 text-xs text-slate-500">By: {entry.changedByName}</p>
                    {entry.remarks && <p className="mt-1 text-xs text-slate-600">{entry.remarks}</p>}
                  </div>
                  <Badge tone="neutral">{formatDate(entry.createdAt)}</Badge>
                </div>
              </Card>
            ))}
          </div>
        ) : historyQuery.data && historyQuery.data.length === 0 ? (
          <EmptyState title="No history yet">No changes have been recorded for this fee structure.</EmptyState>
        ) : null}
      </SidePanel>
    </div>
  )
}
