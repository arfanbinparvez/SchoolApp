import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field, Input, Select } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import {
  applyConcessions,
  deleteConcession,
  listConcessions,
  listYears,
  searchStudents,
  type Concession,
  updateConcession,
} from "@/lib/api"
import { formatCurrency } from "@/lib/format"

const FREQUENCIES = [
  { value: "monthly", label: "Monthly" },
  { value: "annually", label: "Annually" },
  { value: "one_time", label: "One-time" },
]

export function ConcessionsPage() {
  const queryClient = useQueryClient()

  // --- Apply concession state ---
  const [studentQuery, setStudentQuery] = useState("")
  const [selectedStudents, setSelectedStudents] = useState<Array<{ id: number; name: string; admissionNumber: string }>>([])
  const [academicYearId, setAcademicYearId] = useState("")
  const [amount, setAmount] = useState("")
  const [frequency, setFrequency] = useState("monthly")
  const [reason, setReason] = useState("")

  // --- List concessions state ---
  const [filterStudent, setFilterStudent] = useState("")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editAmount, setEditAmount] = useState("")
  const [editFrequency, setEditFrequency] = useState("monthly")
  const [editReason, setEditReason] = useState("")

  const yearsQuery = useQuery({ queryKey: ["concession-years"], queryFn: listYears })
  const studentsQuery = useQuery({
    queryKey: ["concession-students", studentQuery],
    queryFn: () => searchStudents({ q: studentQuery, limit: 8 }),
    enabled: studentQuery.trim().length > 1,
  })
  const concessionsQuery = useQuery({
    queryKey: ["concessions", filterStudent],
    queryFn: () => listConcessions({ studentId: filterStudent.trim().length > 0 ? Number(filterStudent) : undefined }),
    enabled: true,
  })

  const applyMutation = useMutation({
    mutationFn: () =>
      applyConcessions({
        studentIds: selectedStudents.map((s) => s.id),
        academicYearId: Number(academicYearId),
        amount: Number(amount),
        frequency,
        reason: reason,
      }),
    onSuccess: () => {
      setSelectedStudents([])
      setAmount("")
      setReason("")
      void queryClient.invalidateQueries({ queryKey: ["concessions"] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: () =>
      updateConcession(editingId!, {
        amount: Number(editAmount),
        frequency: editFrequency,
        reason: editReason,
      }),
    onSuccess: () => {
      setEditingId(null)
      void queryClient.invalidateQueries({ queryKey: ["concessions"] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteConcession(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["concessions"] }),
  })

  const years = yearsQuery.data ?? []
  const concessions = concessionsQuery.data ?? []

  const filteredConcessions = concessions.filter(
    (c) =>
      filterStudent.trim() === "" ||
      c.studentName.toLowerCase().includes(filterStudent.toLowerCase()) ||
      c.admissionNumber.toLowerCase().includes(filterStudent.toLowerCase()),
  )

  const addStudent = (student: { id: number; name: string; admissionNumber: string }) => {
    if (selectedStudents.some((s) => s.id === student.id)) return
    setSelectedStudents([...selectedStudents, student])
    setStudentQuery("")
  }

  const removeStudent = (id: number) => {
    setSelectedStudents(selectedStudents.filter((s) => s.id !== id))
  }

  const handleApply = (event: React.FormEvent) => {
    event.preventDefault()
    applyMutation.mutate()
  }

  const startEdit = (concession: Concession) => {
    setEditingId(concession.enrollmentId)
    setEditAmount(String(concession.amount))
    setEditFrequency(concession.frequency ?? "monthly")
    setEditReason(concession.reason ?? "")
  }

  const handleUpdate = (event: React.FormEvent) => {
    event.preventDefault()
    updateMutation.mutate()
  }

  const handleDelete = (id: number) => {
    if (!window.confirm("Delete this concession?")) return
    deleteMutation.mutate(id)
  }

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title="Concessions"
        description="Apply, view, edit, and remove fee concessions for students."
      />

      <Card className="mb-5">
        <div className="px-4 py-4">
          <h3 className="mb-3 text-lg font-semibold">Apply concession</h3>
          <p className="mb-3 text-[13px] text-slate-600">
            Select one or more students, choose an academic year, and set the concession amount, frequency, and reason.
          </p>
          <form onSubmit={handleApply} className="space-y-3 md:grid md:grid-cols-3 md:gap-4">
            <Field label="Find student">
              <div className="relative mt-1">
                <Input
                  value={studentQuery}
                  onChange={(event) => setStudentQuery(event.target.value)}
                  placeholder="Search by name or admission no."
                />
                {(studentsQuery.data ?? []).length > 0 ? (
                  <div className="absolute left-0 right-0 mt-1 z-10 rounded-md border border-slate-200 bg-white shadow-lg">
                    {(studentsQuery.data ?? []).map((student) => (
                      <button
                        key={student.id}
                        type="button"
                        onClick={() => addStudent(student)}
                        className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-teal-50"
                      >
                        {student.name} · {student.admissionNumber}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </Field>
            <Field label="Selected students">
              <div className="mt-1 flex flex-wrap gap-2">
                {selectedStudents.map((student) => (
                  <span
                    key={student.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[12px] text-slate-700"
                  >
                    {student.name} · {student.admissionNumber}
                    <button
                      type="button"
                      onClick={() => removeStudent(student.id)}
                      className="ml-1.5 text-slate-400 hover:text-rose-600"
                      aria-label={`Remove ${student.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
                {selectedStudents.length === 0 && (
                  <p className="mt-1 text-[12px] text-slate-400">No students selected</p>
                )}
              </div>
            </Field>
            <Field label="Academic year">
              <Select
                value={academicYearId}
                onChange={(event) => setAcademicYearId(event.target.value)}
                required
              >
                <option value="">Select academic year</option>
                {years.map((year) => (
                  <option key={year.id} value={String(year.id)}>
                    {year.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Amount">
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
              />
            </Field>
            <Field label="Frequency">
              <Select value={frequency} onChange={(event) => setFrequency(event.target.value)} required>
                {FREQUENCIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Reason">
              <Input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Sibling discount, Merit scholarship"
              />
            </Field>
            <div className="md:col-span-3">
              {applyMutation.error instanceof Error ? (
                <Alert tone="error">{applyMutation.error.message}</Alert>
              ) : null}
              {applyMutation.isSuccess ? <Alert tone="success">Concession applied.</Alert> : null}
              <Button type="submit" disabled={applyMutation.isPending || selectedStudents.length === 0 || !academicYearId || !amount}>
                {applyMutation.isPending ? "Applying..." : "Apply concession"}
              </Button>
            </div>
          </form>
        </div>
      </Card>

      <Card className="mb-5">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold">Existing concessions</h3>
            <div className="w-64">
              <Field label="Filter by student">
                <Input
                  value={filterStudent}
                  onChange={(event) => setFilterStudent(event.target.value)}
                  placeholder="Search student..."
                />
              </Field>
            </div>
          </div>

          {concessionsQuery.isLoading ? (
            <LoadingState label="Loading concessions..." />
          ) : concessionsQuery.error instanceof Error ? (
            <Alert tone="error">{concessionsQuery.error.message}</Alert>
          ) : filteredConcessions.length === 0 ? (
            <EmptyState title="No concessions">No concessions have been applied yet.</EmptyState>
          ) : (
            <Table>
              <THead>
                <Th>Student</Th>
                <Th>Admission no.</Th>
                <Th>Academic year</Th>
                <Th className="text-right">Amount</Th>
                <Th>Frequency</Th>
                <Th>Reason</Th>
                <Th className="text-right w-24">Actions</Th>
              </THead>
              <TBody>
                {filteredConcessions.map((concession) => {
                  const isEditing = editingId === concession.enrollmentId
                  return (
                    <tr key={concession.enrollmentId} className="text-[13px]">
                      {isEditing ? (
                        <>
                          <Td colSpan={6}>
                            <form onSubmit={handleUpdate} className="mt-2 space-y-2">
                              <div className="grid gap-3 md:grid-cols-3">
                                <Field label="Amount">
                                  <Input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={editAmount}
                                    onChange={(event) => setEditAmount(event.target.value)}
                                    required
                                  />
                                </Field>
                                <Field label="Frequency">
                                  <Select
                                    value={editFrequency}
                                    onChange={(event) => setEditFrequency(event.target.value)}
                                    required
                                  >
                                    {FREQUENCIES.map((item) => (
                                      <option key={item.value} value={item.value}>
                                        {item.label}
                                      </option>
                                    ))}
                                  </Select>
                                </Field>
                                <Field label="Reason">
                                  <Input
                                    value={editReason}
                                    onChange={(event) => setEditReason(event.target.value)}
                                  />
                                </Field>
                              </div>
                              <div className="flex items-end gap-2">
                                {updateMutation.error instanceof Error ? (
                                  <Alert tone="error">{updateMutation.error.message}</Alert>
                                ) : null}
                                <Button type="submit" disabled={updateMutation.isPending}>
                                  {updateMutation.isPending ? "Saving..." : "Save"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={() => setEditingId(null)}
                                  disabled={updateMutation.isPending}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          </Td>
                        </>
                      ) : (
                        <>
                          <Td>{concession.studentName}</Td>
                          <Td className="tnum">{concession.admissionNumber}</Td>
                          <Td>{concession.academicYear}</Td>
                          <Td className="tnum text-right">{formatCurrency(concession.amount)}</Td>
                          <Td>{concession.frequency ?? "—"}</Td>
                          <Td>{concession.reason ?? "—"}</Td>
                          <Td className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => startEdit(concession)}
                              disabled={updateMutation.isPending || deleteMutation.isPending}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDelete(concession.enrollmentId)}
                              disabled={updateMutation.isPending || deleteMutation.isPending}
                            >
                              Delete
                            </Button>
                          </Td>
                        </>
                      )}
                    </tr>
                  )
                })}
              </TBody>
            </Table>
          )}
        </div>
      </Card>
    </div>
  )
}
