import { Fragment, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Textarea } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { activateFeeKind, createFeeKind, deleteFeeKind, getFeeKindAssignmentsCount, getFeeKindUsage, listFeeKinds, updateFeeKind } from "@/lib/api"
import { asBool } from "@/lib/format"

export function FeeKindsPage() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<number | null>(null)
  const [name, setName] = useState("")
  const [frequency, setFrequency] = useState("monthly")
  const [description, setDescription] = useState("")
  const [isCompulsory, setIsCompulsory] = useState(true)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [deleteConfirmName, setDeleteConfirmName] = useState("")
  const [deleteConfirmAssignments, setDeleteConfirmAssignments] = useState(0)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const feeKindsQuery = useQuery({ queryKey: ["fee-kinds"], queryFn: listFeeKinds })
  const usageQuery = useQuery({
    queryKey: ["fee-kind-usage", expandedId],
    queryFn: () => getFeeKindUsage(expandedId!),
    enabled: expandedId !== null,
  })

  const refreshFeeKinds = () => void queryClient.invalidateQueries({ queryKey: ["fee-kinds"] })

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        frequency,
        description: description.trim() || undefined,
        isCompulsory,
      }
      return editingId === null ? createFeeKind(payload) : updateFeeKind(editingId, payload)
    },
    onSuccess: () => {
      setEditingId(null)
      setName("")
      setFrequency("monthly")
      setDescription("")
      setIsCompulsory(true)
      refreshFeeKinds()
    },
  })

  const activateMutation = useMutation({
    mutationFn: (id: number) => activateFeeKind(id),
    onSuccess: refreshFeeKinds,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteFeeKind(id),
    onSuccess: () => {
      setDeletingId(null)
      setShowDeleteConfirm(false)
      refreshFeeKinds()
    },
  })

  const beginEdit = (feeKind: NonNullable<typeof feeKindsQuery.data>[number]) => {
    setEditingId(feeKind.id)
    setName(feeKind.name)
    setFrequency(feeKind.frequency)
    setDescription(feeKind.description ?? "")
    setIsCompulsory(asBool(feeKind.isCompulsory, feeKind.compulsory))
    saveMutation.reset()
  }

  const cancelEdit = () => {
    setEditingId(null)
    setName("")
    setFrequency("monthly")
    setDescription("")
    setIsCompulsory(true)
    saveMutation.reset()
  }

  const handleDelete = async (id: number, name: string) => {
    const count = await getFeeKindAssignmentsCount(id)
    if (count > 0) {
      setDeletingId(id)
      setDeleteConfirmName(name)
      setDeleteConfirmAssignments(count)
      setShowDeleteConfirm(true)
      return
    }
    deleteMutation.reset()
    deleteMutation.mutate(id)
  }

  const confirmDelete = () => {
    if (!deletingId) return
    deleteMutation.reset()
    deleteMutation.mutate(deletingId)
  }

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title="Fee types"
        description="Define types of fees like tuition, transport, or library fees with their collection frequency."
      />

      <section className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{editingId === null ? "Add fee type" : "Edit fee type"}</h2>
        <form
          className="mt-3 grid gap-3 md:grid-cols-[1.5fr_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!name.trim()) {
              saveMutation.reset()
              return
            }
            saveMutation.mutate()
          }}
        >
          <Field label="Name" htmlFor="fee-kind-name">
            <Input
              id="fee-kind-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g., Tuition Fee"
              required
            />
          </Field>
          <Field label="Billing" htmlFor="fee-kind-frequency">
            <Select
              id="fee-kind-frequency"
              value={frequency}
              onChange={(event) => setFrequency(event.target.value)}
              required
            >
              <option value="monthly">Recurring · Monthly</option>
              <option value="quarterly">Recurring · Quarterly</option>
              <option value="yearly">Recurring · Yearly</option>
              <option value="one_time">One-time</option>
            </Select>
          </Field>
          <div className="flex items-end gap-2">
            <Button
              type="submit"
              disabled={saveMutation.isPending || !name.trim()}
            >
              <Plus aria-hidden className="h-4 w-4" />
              {saveMutation.isPending ? "Saving..." : editingId === null ? "Add" : "Save"}
            </Button>
            {editingId !== null ? (
              <Button type="button" variant="outline" onClick={cancelEdit}>
                <X aria-hidden className="h-4 w-4" />
                Cancel
              </Button>
            ) : null}
          </div>
          <div className="md:col-span-3">
            <Field label="Description (optional)" htmlFor="fee-kind-description">
              <Textarea
                id="fee-kind-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Optional description of this fee type"
                rows={2}
              />
            </Field>
          </div>
          <div className="md:col-span-3">
            <label className="flex items-center gap-2 text-[13px] text-slate-700">
              <input
                type="checkbox"
                checked={isCompulsory}
                onChange={(event) => setIsCompulsory(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              This fee is compulsory for all students
            </label>
          </div>
        </form>
        {saveMutation.error instanceof Error ? (
          <div className="mt-3">
            <Alert tone="error">{saveMutation.error.message}</Alert>
          </div>
        ) : null}
        {activateMutation.error instanceof Error ? (
          <div className="mt-3">
            <Alert tone="error">{activateMutation.error.message}</Alert>
          </div>
        ) : null}
        {deleteMutation.error instanceof Error ? (
          <div className="mt-3">
            <Alert tone="error">{deleteMutation.error.message}</Alert>
          </div>
        ) : null}
      </section>

      {feeKindsQuery.isLoading ? <LoadingState label="Loading fee types..." /> : null}
      {feeKindsQuery.error instanceof Error ? <Alert tone="error">{feeKindsQuery.error.message}</Alert> : null}

      {!feeKindsQuery.isLoading && !feeKindsQuery.error && (feeKindsQuery.data ?? []).length === 0 ? (
        <EmptyState title="No fee types yet">
          Create fee types to define different types of fees for students.
        </EmptyState>
      ) : null}

      {(feeKindsQuery.data ?? []).length > 0 ? (
        <Table
          footer={
            <p className="tnum text-[12px] text-slate-500">
              {(feeKindsQuery.data ?? []).length} {(feeKindsQuery.data ?? []).length === 1 ? "fee type" : "fee types"}
            </p>
          }
        >
          <THead>
            <Th>Name</Th>
            <Th>Recurring</Th>
            <Th>Compulsory</Th>
            <Th className="w-40">
              <span className="sr-only">Actions</span>
            </Th>
          </THead>
          <TBody>
            {(feeKindsQuery.data ?? []).map((feeKind) => {
              const active = asBool(feeKind.isActive, feeKind.active)
              const compulsory = asBool(feeKind.isCompulsory, feeKind.compulsory)
              return (
                <Fragment key={feeKind.id}>
                <tr className="group hover:bg-slate-50/80">
                  <Td>
                    <div>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-left font-medium text-slate-900 hover:text-teal-700"
                        aria-expanded={expandedId === feeKind.id}
                        onClick={() => setExpandedId(expandedId === feeKind.id ? null : feeKind.id)}
                      >
                        {expandedId === feeKind.id ? <ChevronDown aria-hidden className="h-4 w-4" /> : <ChevronRight aria-hidden className="h-4 w-4" />}
                        {feeKind.name}
                      </button>
                      {feeKind.description ? (
                        <p className="mt-0.5 text-[12px] text-slate-500">{feeKind.description}</p>
                      ) : null}
                      {!active ? <p className="mt-0.5 text-[11px] text-amber-700">Inactive</p> : null}
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={feeKind.frequency === "one_time" ? "neutral" : "success"} dot={feeKind.frequency !== "one_time"}>
                      {feeKind.frequency === "one_time" ? "No" : "Yes"}
                    </Badge>
                    <p className="mt-0.5 text-[11px] capitalize text-slate-500">{feeKind.frequency.replace("_", " ")}</p>
                  </Td>
                  <Td>
                    <Badge tone={compulsory ? "success" : "neutral"} dot={compulsory}>
                      {compulsory ? "Yes" : "No"}
                    </Badge>
                  </Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      {!active ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Activate ${feeKind.name}`}
                          title="Activate fee type"
                          onClick={() => {
                            activateMutation.reset()
                            activateMutation.mutate(feeKind.id)
                          }}
                          disabled={activateMutation.isPending}
                        >
                          <Plus aria-hidden className="h-4 w-4" />
                        </Button>
                      ) : null}
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Edit ${feeKind.name}`}
                          title="Edit fee type"
                        onClick={() => beginEdit(feeKind)}
                      >
                        <Pencil aria-hidden className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Delete ${feeKind.name}`}
                        title="Delete fee type and wipe its charges and payments"
                        onClick={() => handleDelete(feeKind.id, feeKind.name)}
                        disabled={deleteMutation.isPending || deletingId !== null}
                      >
                        <Trash2 aria-hidden className="h-4 w-4 text-rose-600" />
                      </Button>
                    </div>
                  </Td>
                </tr>
                {expandedId === feeKind.id ? (
                  <tr className="bg-slate-50/70">
                    <Td colSpan={4}>
                      {usageQuery.isLoading ? <p className="text-sm text-slate-500">Loading fee usage…</p> : null}
                      {usageQuery.error instanceof Error ? <Alert tone="error">{usageQuery.error.message}</Alert> : null}
                      {usageQuery.data ? (
                        <div className="grid gap-3 text-sm sm:grid-cols-2">
                          <div>
                            <p className="font-medium text-slate-800">Applied to classes</p>
                            <p className="mt-1 text-slate-600">{usageQuery.data.appliedClasses.length ? usageQuery.data.appliedClasses.join(", ") : "Not applied to any classes yet"}</p>
                          </div>
                          {feeKind.frequency !== "one_time" ? (
                            <div>
                              <p className="font-medium text-slate-800">Applied months</p>
                              <p className="mt-1 text-slate-600">{usageQuery.data.appliedMonths.length ? usageQuery.data.appliedMonths.map((month) => new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`))).join(", ") : "No recurring charges applied yet"}</p>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </Td>
                  </tr>
                ) : null}
                </Fragment>
              )
            })}
          </TBody>
        </Table>
      ) : null}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setShowDeleteConfirm(false)} />
          <div className="bg-white rounded-xl p-6 max-w-md w-full shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Delete fee type?</h3>
            <p className="text-sm text-slate-600 mb-4">
              Deleting <strong>"{deleteConfirmName}"</strong> will permanently remove it and wipe all related data:
            </p>
            <ul className="text-sm text-slate-600 list-disc list-inside mb-4 space-y-1">
              <li>All fee charges assigned to this fee type</li>
              <li>All fee payments recorded against this fee type</li>
              <li>All related fee structures and route fares</li>
            </ul>
            <p className="text-xs text-amber-700 mb-4">
              {deleteConfirmAssignments} charge/payment record(s) will be deleted. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={confirmDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting…" : "Delete permanently"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
