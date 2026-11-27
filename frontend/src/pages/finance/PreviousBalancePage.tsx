import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { DateInput, Field, Input, Select } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import {
  deletePreviousBalance,
  getClassRoster,
  listClasses,
  listPreviousBalances,
  listYears,
  payTowardPreviousBalance,
  savePreviousBalance,
  savePreviousBalancesBulk,
  type PreviousBalanceRow,
  type RosterRow,
} from "@/lib/api"
import { classTitle, formatCurrency, todayIso } from "@/lib/format"

export function PreviousBalancePage() {
  const queryClient = useQueryClient()

  // --- Class-wise assignment state ---
  const [academicYearId, setAcademicYearId] = useState("")
  const [classId, setClassId] = useState("")
  const [roster, setRoster] = useState<RosterRow[] | null>(null)
  const [balanceInputs, setBalanceInputs] = useState<Record<number, string>>({})
  const [assignRemarks, setAssignRemarks] = useState("")

  // --- Search carried balances state ---
  const [balanceSearch, setBalanceSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")

  // --- Row action state ---
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editAmount, setEditAmount] = useState("")
  const [editRemarks, setEditRemarks] = useState("")
  const [payingId, setPayingId] = useState<number | null>(null)
  const [payAmount, setPayAmount] = useState("")
  const [payPaidOn, setPayPaidOn] = useState(() => todayIso())
  const [payMode, setPayMode] = useState("cash")
  const [payReceipt, setPayReceipt] = useState("")
  const [payRemarks, setPayRemarks] = useState("")

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const classesQuery = useQuery({
    queryKey: ["classes", academicYearId],
    queryFn: () => listClasses(Number(academicYearId)),
    enabled: academicYearId !== "",
  })
  const balancesQuery = useQuery({
    queryKey: ["previous-balances", debouncedSearch],
    queryFn: () => listPreviousBalances(debouncedSearch),
    enabled: debouncedSearch.trim().length >= 2,
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["previous-balances"] })
    void queryClient.invalidateQueries({ queryKey: ["previous-balance"] })
    void queryClient.invalidateQueries({ queryKey: ["finance-dashboard"] })
    void queryClient.invalidateQueries({ queryKey: ["finance-dashboard-breakdown"] })
    void queryClient.invalidateQueries({ queryKey: ["statement"] })
  }

  const openClassMutation = useMutation({
    mutationFn: () => getClassRoster(Number(classId), Number(academicYearId)),
    onSuccess: (rows) => {
      setRoster(rows)
      setBalanceInputs({})
    },
  })

  const bulkSaveMutation = useMutation({
    mutationFn: () => {
      const entries = (roster ?? [])
        .filter((row) => {
          const raw = balanceInputs[row.studentId]
          return raw !== undefined && raw.trim() !== ""
        })
        .map((row) => ({
          studentId: row.studentId,
          amount: Number(balanceInputs[row.studentId]),
        }))
      return savePreviousBalancesBulk({
        entries,
        remarks: assignRemarks.trim() || undefined,
      })
    },
    onSuccess: () => {
      setRoster(null)
      setBalanceInputs({})
      setAssignRemarks("")
      refresh()
    },
  })

  const updateMutation = useMutation({
    mutationFn: (studentId: number) =>
      savePreviousBalance(studentId, {
        amount: Number(editAmount),
        remarks: editRemarks.trim() || undefined,
      }),
    onSuccess: () => {
      setEditingId(null)
      refresh()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (studentId: number) => deletePreviousBalance(studentId),
    onSuccess: refresh,
  })

  const payMutation = useMutation({
    mutationFn: (studentId: number) =>
      payTowardPreviousBalance(studentId, {
        amount: Number(payAmount),
        paidOn: payPaidOn,
        receiptNumber: payReceipt.trim() || undefined,
        paymentMode: payMode,
        remarks: payRemarks.trim() || undefined,
      }),
    onSuccess: () => {
      setPayingId(null)
      setPayAmount("")
      setPayPaidOn(todayIso())
      setPayMode("cash")
      setPayReceipt("")
      setPayRemarks("")
      refresh()
    },
  })

  const classes = classesQuery.data ?? []
  const balances = balancesQuery.data ?? []
  const searchActive = debouncedSearch.trim().length >= 2

  const filledCount = roster
    ? roster.filter((row) => {
        const raw = balanceInputs[row.studentId]
        return raw !== undefined && raw.trim() !== ""
      }).length
    : 0

  const startEdit = (row: PreviousBalanceRow) => {
    setEditingId(row.studentId)
    setPayingId(null)
    setEditAmount(String(row.amount))
    setEditRemarks(row.remarks ?? "")
  }

  const startPay = (row: PreviousBalanceRow) => {
    setPayingId(row.studentId)
    setEditingId(null)
    setPayAmount("")
    setPayPaidOn(todayIso())
    setPayMode("cash")
    setPayReceipt("")
    setPayRemarks("")
  }

  const handleUpdate = (event: React.FormEvent) => {
    event.preventDefault()
    if (editingId !== null) updateMutation.mutate(editingId)
  }

  const handlePay = (event: React.FormEvent) => {
    event.preventDefault()
    if (payingId !== null) payMutation.mutate(payingId)
  }

  const handleDelete = (row: PreviousBalanceRow) => {
    if (!window.confirm(`Delete the carried previous balance of ${row.studentName}?`)) return
    deleteMutation.mutate(row.studentId)
  }

  const actionPending = updateMutation.isPending || deleteMutation.isPending || payMutation.isPending

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title="Previous balance"
        description="Carried balances brought in from manual records. Assign class-wise, then search and settle them here."
      />

      <Card className="mb-5">
        <div className="px-4 py-4">
          <h3 className="mb-3 text-lg font-semibold">Assign previous balance by class</h3>
          <p className="mb-3 text-[13px] text-slate-600">
            Pick an academic year and class, open it, enter balances for the students who carry one (leave blank to skip, 0 to clear), then save.
          </p>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <Field label="Academic year">
              <Select
                value={academicYearId}
                onChange={(event) => {
                  setAcademicYearId(event.target.value)
                  setClassId("")
                  setRoster(null)
                }}
                required
              >
                <option value="">Select academic year</option>
                {(yearsQuery.data ?? []).map((year) => (
                  <option key={year.id} value={String(year.id)}>
                    {year.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Class">
              <Select
                value={classId}
                onChange={(event) => {
                  setClassId(event.target.value)
                  setRoster(null)
                }}
                disabled={academicYearId === ""}
                required
              >
                <option value="">Select class</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={String(cls.id)}>
                    {classTitle(cls.grade, cls.section)}
                  </option>
                ))}
              </Select>
            </Field>
            <Button
              type="button"
              onClick={() => openClassMutation.mutate()}
              disabled={!academicYearId || !classId || openClassMutation.isPending}
            >
              {openClassMutation.isPending ? "Opening..." : "Open class"}
            </Button>
          </div>
          {classesQuery.error instanceof Error ? <div className="mt-2"><Alert tone="error">{classesQuery.error.message}</Alert></div> : null}
          {openClassMutation.error instanceof Error ? <div className="mt-2"><Alert tone="error">{openClassMutation.error.message}</Alert></div> : null}

          {roster ? (
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm text-slate-600">
                  {roster.length} students · {filledCount} with a balance entered
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRoster(null)}
                >
                  Close
                </Button>
              </div>
              <Table>
                <THead>
                  <Th>Student name</Th>
                  <Th>Admission no.</Th>
                  <Th>Father name</Th>
                  <Th>Mother name</Th>
                  <Th className="w-40">Previous balance (₹)</Th>
                </THead>
                <TBody>
                  {roster.map((row) => (
                    <tr key={row.enrollmentId} className="text-[13px]">
                      <Td>{row.studentName}</Td>
                      <Td className="tnum">{row.admissionNumber}</Td>
                      <Td>{row.fatherName ?? "—"}</Td>
                      <Td>{row.motherName ?? "—"}</Td>
                      <Td>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={balanceInputs[row.studentId] ?? ""}
                          onChange={(event) =>
                            setBalanceInputs((current) => ({
                              ...current,
                              [row.studentId]: event.target.value,
                            }))
                          }
                          placeholder="Optional"
                        />
                      </Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
              <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                <Field label="Remarks (applied to all)">
                  <Input
                    value={assignRemarks}
                    onChange={(event) => setAssignRemarks(event.target.value)}
                    placeholder="e.g. Carried from manual register"
                  />
                </Field>
                <div>
                  {bulkSaveMutation.error instanceof Error ? (
                    <Alert tone="error">{bulkSaveMutation.error.message}</Alert>
                  ) : null}
                  {bulkSaveMutation.isSuccess ? <Alert tone="success">Previous balances saved.</Alert> : null}
                  <Button
                    type="button"
                    className="mt-1"
                    disabled={bulkSaveMutation.isPending || filledCount === 0}
                    onClick={() => bulkSaveMutation.mutate()}
                  >
                    {bulkSaveMutation.isPending ? "Saving..." : `Save ${filledCount} balance${filledCount === 1 ? "" : "s"}`}
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <div className="px-4 py-4">
          <h3 className="mb-3 text-lg font-semibold">Carried balances</h3>
          <p className="mb-3 text-[13px] text-slate-600">
            Search by student name or admission number to view, edit, settle, or remove a carried balance.
          </p>
          <div className="w-full md:w-96">
            <Field label="Search student">
              <Input
                value={balanceSearch}
                onChange={(event) => {
                  setBalanceSearch(event.target.value)
                  const value = event.target.value.trim()
                  if (value.length >= 2) {
                    setDebouncedSearch(value)
                  } else {
                    setDebouncedSearch("")
                  }
                }}
                placeholder="Type at least 2 characters..."
              />
            </Field>
          </div>

          {!searchActive ? (
            <EmptyState title="Search for a student">
              Enter a student name or admission number to see their carried previous balance.
            </EmptyState>
          ) : balancesQuery.isLoading ? (
            <LoadingState label="Searching previous balances..." />
          ) : balancesQuery.error instanceof Error ? (
            <Alert tone="error">{balancesQuery.error.message}</Alert>
          ) : balances.length === 0 ? (
            <EmptyState title="No matches">
              No carried previous balances match this search.
            </EmptyState>
          ) : (
            <Table>
              <THead>
                <Th>Student</Th>
                <Th>Admission no.</Th>
                <Th className="text-right">Amount set</Th>
                <Th className="text-right">Paid</Th>
                <Th className="text-right">Remaining</Th>
                <Th>Remarks</Th>
                <Th className="text-right w-40">Actions</Th>
              </THead>
              <TBody>
                {balances.map((row) => {
                  const isEditing = editingId === row.studentId
                  const isPaying = payingId === row.studentId
                  return (
                    <tr key={row.studentId} className="text-[13px]">
                      {isEditing || isPaying ? (
                        <Td colSpan={7}>
                          {isEditing ? (
                            <form onSubmit={handleUpdate} className="mt-2 space-y-2">
                              <div className="grid gap-3 md:grid-cols-3">
                                <Field label="Amount (₹)">
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={editAmount}
                                    onChange={(event) => setEditAmount(event.target.value)}
                                    required
                                  />
                                </Field>
                                <Field label="Remarks">
                                  <Input
                                    value={editRemarks}
                                    onChange={(event) => setEditRemarks(event.target.value)}
                                  />
                                </Field>
                              </div>
                              <div className="flex items-end gap-2">
                                {updateMutation.error instanceof Error ? (
                                  <Alert tone="error">{updateMutation.error.message}</Alert>
                                ) : null}
                                <Button type="submit" disabled={actionPending}>
                                  {updateMutation.isPending ? "Saving..." : "Save"}
                                </Button>
                                <Button type="button" variant="outline" onClick={() => setEditingId(null)} disabled={actionPending}>
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <form onSubmit={handlePay} className="mt-2 space-y-2">
                              <div className="grid gap-3 md:grid-cols-4">
                                <Field label="Amount (₹)">
                                  <Input
                                    type="number"
                                    min="0.01"
                                    max={row.remaining}
                                    step="0.01"
                                    value={payAmount}
                                    onChange={(event) => setPayAmount(event.target.value)}
                                    required
                                  />
                                </Field>
                                <Field label="Date paid">
                                  <DateInput value={payPaidOn} onChange={setPayPaidOn} required />
                                </Field>
                                <Field label="Mode">
                                  <Select value={payMode} onChange={(event) => setPayMode(event.target.value)} required>
                                    <option value="cash">Cash</option>
                                    <option value="upi">UPI</option>
                                    <option value="cheque">Cheque</option>
                                    <option value="bank">Bank</option>
                                  </Select>
                                </Field>
                                <Field label="Receipt no.">
                                  <Input value={payReceipt} onChange={(event) => setPayReceipt(event.target.value)} placeholder="Optional" />
                                </Field>
                              </div>
                              <Field label="Remarks">
                                <Input value={payRemarks} onChange={(event) => setPayRemarks(event.target.value)} placeholder="Optional" />
                              </Field>
                              <div className="flex items-end gap-2">
                                {payMutation.error instanceof Error ? (
                                  <Alert tone="error">{payMutation.error.message}</Alert>
                                ) : null}
                                <Button type="submit" disabled={actionPending || !payAmount}>
                                  {payMutation.isPending ? "Recording..." : "Record payment"}
                                </Button>
                                <Button type="button" variant="outline" onClick={() => setPayingId(null)} disabled={actionPending}>
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          )}
                        </Td>
                      ) : (
                        <>
                          <Td>{row.studentName}</Td>
                          <Td className="tnum">{row.admissionNumber}</Td>
                          <Td className="tnum text-right">{formatCurrency(row.amount)}</Td>
                          <Td className="tnum text-right">{formatCurrency(row.paid)}</Td>
                          <Td className={`tnum text-right font-medium ${row.remaining > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                            {formatCurrency(row.remaining)}
                          </Td>
                          <Td>{row.remarks ?? "—"}</Td>
                          <Td className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => startEdit(row)}
                              disabled={actionPending}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => startPay(row)}
                              disabled={actionPending || row.remaining <= 0}
                              title={row.remaining <= 0 ? "No remaining balance" : "Record payment toward balance"}
                            >
                              Pay
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDelete(row)}
                              disabled={actionPending}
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
