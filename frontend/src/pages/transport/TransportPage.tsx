import { useEffect, useState } from "react"
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { DateInput, Field, Input, Select, Textarea } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import {
  activateFeeKind,
  activateRoute,
  assignRoute,
  changeAssignedRoute,
  createFeeKind,
  createRoute,
  createRouteFare,
  deactivateRoute,
  getRouteAssignments,
  getRouteFareHistory,
  getStudentEnrollments,
  listAllFeeKinds,
  listRouteFares,
  listRouteStudents,
  listRoutes,
  listYears,
  searchStudents,
  updateRoute,
  updateRouteFare,
  type RouteFare,
} from "@/lib/api"
import { formatCurrency, formatDate, todayIso } from "@/lib/format"
import { cn } from "@/lib/utils"

export function TransportPage() {
  const client = useQueryClient()
  const [routeName, setRouteName] = useState("")
  const [editingRoute, setEditingRoute] = useState<number | null>(null)
  const [yearId, setYearId] = useState("")
  const [fareRouteId, setFareRouteId] = useState("")
  const [fareAmount, setFareAmount] = useState("")
  const [editingFare, setEditingFare] = useState<RouteFare | null>(null)
  const [effectiveDate, setEffectiveDate] = useState(todayIso())
  const [remarks, setRemarks] = useState("")
  const [studentSearch, setStudentSearch] = useState("")
  const [selectedStudents, setSelectedStudents] = useState<number[]>([])
  const [assignmentRoute, setAssignmentRoute] = useState("")
  const [changeReasons, setChangeReasons] = useState<Record<number, string>>({})
  const [error, setError] = useState("")
  const [assignmentError, setAssignmentError] = useState("")
  const [assignmentSuccess, setAssignmentSuccess] = useState("")
  const [reloadAfterAssignment, setReloadAfterAssignment] = useState(false)
  const [section, setSection] = useState<"routes" | "assign" | "students">("routes")
  const [rosterMode, setRosterMode] = useState<"route" | "search">("route")
  const [rosterRouteId, setRosterRouteId] = useState("")
  const [rosterSearch, setRosterSearch] = useState("")
  const [transportFeeKind, setTransportFeeKind] = useState<{ id: number; name: string } | null>(null)
  const [creatingFeeKind, setCreatingFeeKind] = useState(false)

  useEffect(() => {
    if (!assignmentSuccess) return
    const timeout = window.setTimeout(() => {
      if (reloadAfterAssignment) window.location.reload()
      else setAssignmentSuccess("")
    }, 5000)
    return () => window.clearTimeout(timeout)
  }, [assignmentSuccess, reloadAfterAssignment])

  const routesQuery = useQuery({ queryKey: ["transport-routes"], queryFn: listRoutes })
  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const allFeeKindsQuery = useQuery({ queryKey: ["fee-kinds-all"], queryFn: listAllFeeKinds })
  const routes = routesQuery.data ?? []
  const years = yearsQuery.data ?? []
  const activeYearId = yearId || String(years.find((year) => year.isCurrent ?? year.current)?.id ?? years[0]?.id ?? "")
  const faresQuery = useQuery({ queryKey: ["route-fares", activeYearId], queryFn: () => listRouteFares(undefined, Number(activeYearId)), enabled: Boolean(activeYearId) })

  // Students by route search. Works with or without a route selected.
  const routeStudentsQuery = useQuery({ queryKey: ["route-students", rosterRouteId], queryFn: () => listRouteStudents(Number(rosterRouteId)), enabled: Boolean(rosterRouteId) })
  const allStudentsQuery = useQuery({ queryKey: ["transport-all-students", rosterSearch], queryFn: () => searchStudents({ q: rosterSearch, limit: 50 }), enabled: Boolean(rosterSearch.trim().length > 0) && !rosterRouteId })
  const routeSelected = Boolean(rosterRouteId)
  const routeStudents: Array<{ studentId: number; studentName: string; className: string; fatherName: string; contact: string; address: string }> = routeSelected ? (routeStudentsQuery.data ?? []) : (allStudentsQuery.data ?? []).map((s) => ({
    studentId: s.id,
    studentName: s.name,
    className: s.className ?? "",
    fatherName: s.fatherName ?? "",
    contact: s.contactNumber ?? "",
    address: "",
  }))
  const filteredRouteStudents = routeStudents.filter((s) =>
    s.studentName.toLowerCase().includes(rosterSearch.toLowerCase()) ||
    s.className.toLowerCase().includes(rosterSearch.toLowerCase()) ||
    s.contact.includes(rosterSearch)
  )

  const currentYearId = years.find((year) => year.isCurrent ?? year.current)?.id

  // Assign route tab queries
  const assignStudentSearchQuery = useQuery({
    queryKey: ["transport-assign-students", studentSearch],
    queryFn: () => searchStudents({ q: studentSearch, limit: 8 }),
    enabled: studentSearch.trim().length > 1,
  })
  const matchingStudentEnrollments = useQueries({
    queries: (assignStudentSearchQuery.data ?? []).map((student) => ({
      queryKey: ["transport-current-enrollment", student.id],
      queryFn: () => getStudentEnrollments(student.id),
      enabled: Boolean(years.find((year) => year.isCurrent ?? year.current)),
    })),
  })
  const eligibleStudents = (assignStudentSearchQuery.data ?? []).flatMap((student, index) => {
    const enrollment = matchingStudentEnrollments[index]?.data?.find((item) => item.academicYearId === currentYearId && item.status.toLowerCase().includes("active"))
    return enrollment ? [{ student, enrollment }] : []
  })
  const candidateAssignments = useQueries({
    queries: eligibleStudents.map(({ enrollment }) => ({ queryKey: ["transport-current-route", enrollment.id], queryFn: () => getRouteAssignments(enrollment.id) })),
  })
  const historyQuery = useQuery({ queryKey: ["route-fare-history", editingFare?.id], queryFn: () => getRouteFareHistory(editingFare!.id), enabled: Boolean(editingFare) })

  const refresh = () => { void client.invalidateQueries({ queryKey: ["transport-routes"] }); void client.invalidateQueries({ queryKey: ["route-fares"] }); void client.invalidateQueries({ queryKey: ["route-assignments"] }) }

  const routeMutation = useMutation({ mutationFn: () => editingRoute ? updateRoute(editingRoute, { name: routeName.trim() }) : createRoute({ name: routeName.trim() }), onSuccess: () => { setRouteName(""); setEditingRoute(null); setError(""); refresh() }, onError: (e) => setError(e.message) })
  const deleteMutation = useMutation({ mutationFn: deactivateRoute, onSuccess: refresh, onError: (e) => setError(e.message) })
  const activateMutation = useMutation({ mutationFn: activateRoute, onSuccess: refresh, onError: (e) => setError(e.message) })
  const fareMutation = useMutation({ mutationFn: () => editingFare ? updateRouteFare(editingFare.id, { feeKindId: Number(fareFeeKindId), monthlyFare: Number(fareAmount), effectiveDate, remarks: remarks.trim() }) : createRouteFare({ routeId: Number(fareRouteId), academicYearId: Number(activeYearId), feeKindId: Number(fareFeeKindId), monthlyFare: Number(fareAmount) }), onSuccess: () => { setFareAmount(""); setRemarks(""); setEditingFare(null); setError(""); refresh() }, onError: (e) => setError(e.message) })
  const createFeeKindMutation = useMutation({
    mutationFn: () => createFeeKind({ name: "Transport Fee", frequency: "monthly", description: "Monthly transport fare charged per student based on assigned route", isCompulsory: false }),
    onSuccess: (kind) => { setTransportFeeKind({ id: kind.id, name: kind.name }); setCreatingFeeKind(false); refresh() },
    onError: (e) => setError(`Failed to create Transport Fee: ${e.message}`),
  })
  const activateFeeKindMutation = useMutation({
    mutationFn: (id: number) => activateFeeKind(id),
    onSuccess: (_, id) => { setCreatingFeeKind(false); const kind = allKinds.find((k) => k.id === id); if (kind) setTransportFeeKind({ id: kind.id, name: kind.name }); refresh() },
    onError: (e) => setError(`Failed to activate Transport Fee: ${e.message}`),
  })
  const assignMutation = useMutation({ mutationFn: async () => {
    const results: string[] = []
    for (const id of selectedStudents) {
      const enrollments = await getStudentEnrollments(id)
      const enrollment = enrollments.find((item) => item.academicYearId === currentYearId && item.status.toLowerCase().includes("active"))
      if (!enrollment) { results.push(`${id}: no active enrollment in the current academic year`); continue }
      try {
        const assignments = await getRouteAssignments(enrollment.id)
        const current = assignments.find((item) => !item.endDate)
        const today = todayIso()
        if (current) {
          if (current.routeId === Number(assignmentRoute)) {
            results.push(`${enrollment.studentName}: Same route already assigned.`)
            continue
          }
          const reason = changeReasons[id]?.trim()
          if (!reason) { results.push(`${enrollment.studentName}: enter a reason to change the route`); continue }
          const currentStart = new Date(`${current.startDate}T00:00:00`)
          const todayDate = new Date(`${today}T00:00:00`)
          const startDay = currentStart >= todayDate ? currentStart : todayDate
          startDay.setDate(startDay.getDate() + (currentStart >= todayDate ? 1 : 0))
          const newStartDate = `${startDay.getFullYear()}-${String(startDay.getMonth() + 1).padStart(2, "0")}-${String(startDay.getDate()).padStart(2, "0")}`
          const previousDay = new Date(`${newStartDate}T00:00:00`)
          previousDay.setDate(previousDay.getDate() - 1)
          const previousEnd = `${previousDay.getFullYear()}-${String(previousDay.getMonth() + 1).padStart(2, "0")}-${String(previousDay.getDate()).padStart(2, "0")}`
          await changeAssignedRoute(enrollment.id, { routeId: Number(assignmentRoute), previousEndDate: previousEnd, newStartDate, reason })
        } else await assignRoute(enrollment.id, { routeId: Number(assignmentRoute), startDate: today })
      } catch (e) { results.push(`${enrollment.studentName}: ${e instanceof Error ? e.message : "assignment failed"}`) }
    }
    return results
  }, onSuccess: (failures) => { const completed = selectedStudents.length - failures.length; setAssignmentSuccess(completed > 0 ? `Route assigned to ${completed} ${completed === 1 ? "student" : "students"}.` : ""); setAssignmentError(failures.length ? `Some assignments need attention: ${failures.join("; ")}` : ""); setReloadAfterAssignment(completed > 0 && failures.length === 0); void client.invalidateQueries({ queryKey: ["route-assignments"] }); void client.invalidateQueries({ queryKey: ["finance-dashboard"] }); void client.invalidateQueries({ queryKey: ["statement"] }) }, onError: (e) => setAssignmentError(e.message) })

  // Auto-detect Transport Fee fee type — only active ones can be used for fares
  const allKinds = allFeeKindsQuery.data ?? []
  const activeTransportFeeKind = allKinds.find((kind) =>
    kind.isActive !== false &&
    kind.frequency === "monthly" &&
    /transport/i.test(kind.name)
  )
  const anyTransportFeeKind = allKinds.find((kind) =>
    /transport/i.test(kind.name)
  )
  const transportFeeKindId = activeTransportFeeKind?.id

  useEffect(() => {
    if (transportFeeKindId) {
      const kind = allKinds.find((k) => k.id === transportFeeKindId)
      setTransportFeeKind(kind ? { id: kind.id, name: kind.name } : null)
    } else {
      setTransportFeeKind(null)
    }
  }, [transportFeeKindId, allKinds])

  const fareFeeKindId = transportFeeKind ? String(transportFeeKind.id) : ""

  return <div>
    <PageHeader title="Transport" description="Manage routes, assign route fares, and assign transport to enrollments." />
    <div className="mb-4 flex items-center gap-3 px-3 border-b border-slate-200 pb-2">
      <button
        type="button"
        onClick={() => setSection("routes")}
        className={cn(
          "border-b-2 pb-1.5 text-[13px] font-medium transition-colors",
          section === "routes" ? "border-teal-700 text-teal-800" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900",
        )}
      >
        Routes & fares
      </button>
      <button
        type="button"
        onClick={() => setSection("assign")}
        className={cn(
          "border-b-2 pb-1.5 text-[13px] font-medium transition-colors",
          section === "assign" ? "border-teal-700 text-teal-800" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900",
        )}
      >
        Assign route
      </button>
      <button
        type="button"
        onClick={() => setSection("students")}
        className={cn(
          "border-b-2 pb-1.5 text-[13px] font-medium transition-colors",
          section === "students" ? "border-teal-700 text-teal-800" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900",
        )}
      >
        Students by route
      </button>
    </div>
    {error ? <div className="mb-4"><Alert tone="error">{error}</Alert></div> : null}
    {(routesQuery.isLoading || yearsQuery.isLoading) ? <LoadingState label="Loading transport setup..." /> : null}

    {section === "routes" ? (
      <>
        <Card>
          <div className="px-5 py-4">
            <h2 className="mb-3 text-[16px] font-semibold text-slate-900">Routes</h2>
            <form className="mb-5 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); routeMutation.mutate() }}>
              <div className="flex-1"><Field label={editingRoute ? "Edit route name" : "New route name"}><Input required maxLength={100} value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="e.g. North Zone" /></Field></div>
              <Button type="submit" disabled={!routeName.trim() || routeMutation.isPending}>{routeMutation.isPending ? "Saving..." : editingRoute ? "Save" : "Add route"}</Button>
              {editingRoute ? <Button type="button" variant="ghost" onClick={() => { setEditingRoute(null); setRouteName("") }}>Cancel</Button> : null}
            </form>
            {routes.length ? (
              <Table>
                <THead>
                  <Th>Route</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </THead>
                <TBody>
                  {routes.map((route) => (
                    <tr key={route.id}>
                      <Td className="font-medium">{route.name}</Td>
                      <Td>{route.isActive ? "Active" : "Inactive"}</Td>
                      <Td>
                        <div className="flex gap-2">
                          {route.isActive ? (
                            <>
                              <Button size="sm" variant="secondary" onClick={() => { setEditingRoute(route.id); setRouteName(route.name) }}>Edit</Button>
                              <Button size="sm" variant="ghost" onClick={() => { if (window.confirm(`Delete ${route.name}? All student route assignments and fares on this route will be removed.`)) deleteMutation.mutate(route.id) }}>Delete</Button>
                            </>
                          ) : (
                            <Button size="sm" variant="secondary" onClick={() => activateMutation.mutate(route.id)}>Reactivate</Button>
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState title="No routes yet">Create a route to start assigning fares.</EmptyState>
            )}
          </div>
        </Card>

        <Card className="mt-5">
          <div className="px-5 py-4">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-slate-900">Route fares</h2>
                <p className="text-[12px] text-slate-500">Set a monthly fare for each route. The fare applies to every student assigned to that route.</p>
              </div>
              <Field label="Academic year"><Select value={activeYearId} onChange={(e) => setYearId(e.target.value)}><option value="">Select year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</Select></Field>
            </div>
            {!transportFeeKind && !creatingFeeKind ? (
              <div className="mb-4 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-sm">
                {anyTransportFeeKind ? (
                  <>
                    <strong>Transport fee type exists but is inactive.</strong>
                    <Button onClick={() => { setCreatingFeeKind(true); activateFeeKindMutation.mutate(anyTransportFeeKind.id) }} size="sm" className="ml-2">Activate Transport Fee</Button>
                  </>
                ) : (
                  <>
                    <strong>Transport fee type not found.</strong> A monthly Transport fee type is required to assign route fares.
                    <Button onClick={() => { setCreatingFeeKind(true); createFeeKindMutation.mutate() }} size="sm" className="ml-2">Create Transport Fee</Button>
                  </>
                )}
              </div>
            ) : null}
            {creatingFeeKind ? (
              <div className="mb-4 p-3 rounded-lg border border-teal-200 bg-teal-50 text-teal-900 text-sm">
                {anyTransportFeeKind ? "Activating Transport fee type…" : "Creating Transport fee type…"}
                <Button variant="outline" size="sm" onClick={() => { setCreatingFeeKind(false); createFeeKindMutation.reset(); activateFeeKindMutation.reset() }} className="ml-2">Cancel</Button>
              </div>
            ) : null}
            {transportFeeKind && (
              <>
                <form className="mb-4 grid gap-3 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); fareMutation.mutate() }}>
                  <Field label="Route"><Select required value={editingFare ? String(editingFare.routeId) : fareRouteId} disabled={Boolean(editingFare)} onChange={(e) => setFareRouteId(e.target.value)}><option value="">Select route</option>{routes.filter((route) => route.isActive).map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</Select></Field>
                  <Field label="Fee type"><Select required value={fareFeeKindId} disabled onChange={() => {}}><option value="">Select fee type</option><option key={transportFeeKind.id} value={transportFeeKind.id}>{transportFeeKind.name} (monthly)</option></Select></Field>
                  <Field label="Monthly fare (₹)"><Input required type="number" min="0" step="0.01" value={fareAmount} onChange={(e) => setFareAmount(e.target.value)} /></Field>
                  {editingFare ? <><Field label="Effective date"><DateInput value={effectiveDate} onChange={setEffectiveDate} required /></Field><Field label="Change notes"><Input required maxLength={2000} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Reason for fare change" /></Field></> : null}
                  <div className="flex items-end gap-2"><Button type="submit" disabled={!activeYearId || !fareAmount || (!editingFare && !fareRouteId) || fareMutation.isPending}>{fareMutation.isPending ? "Saving..." : editingFare ? "Save fare" : "Set fare"}</Button>{editingFare ? <Button type="button" variant="ghost" onClick={() => { setEditingFare(null); setFareAmount(""); setRemarks(""); setEffectiveDate(todayIso()) }}>Cancel</Button> : null}</div>
                </form>
                <div className="mb-4">{(faresQuery.data ?? []).length ? (
                  <Table>
                    <THead>
                      <Th>Route</Th>
                      <Th>Fee type</Th>
                      <Th>Monthly fare</Th>
                      <Th className="text-center">Applies to students on route</Th>
                      <Th>Actions</Th>
                    </THead>
                    <TBody>
                      {(faresQuery.data ?? []).map((fare) => {
                        const routeActive = routes.find((route) => route.id === fare.routeId)?.isActive
                        return (
                          <tr key={fare.id}>
                            <Td>{fare.routeName}{routeActive === false ? <span className="ml-2 text-[11px] text-slate-500">Inactive</span> : null}</Td>
                            <Td>{fare.feeKindName}</Td>
                            <Td>{formatCurrency(fare.monthlyFare)}</Td>
                            <Td className="text-center">{fare.routeName} route students</Td>
                            <Td><Button size="sm" variant="secondary" onClick={() => { setEditingFare(fare); setFareAmount(String(fare.monthlyFare)); setRemarks(""); setEffectiveDate(todayIso()) }}>Edit / history</Button></Td>
                          </tr>
                        )
                      })}
                    </TBody>
                  </Table>
                ) : (
                  <p className="py-5 text-center text-[13px] text-slate-500">No fares set for this year.</p>
                )}</div>
                {editingFare && historyQuery.data?.length ? <div className="mt-4 rounded-lg bg-slate-50 p-3"><h3 className="mb-2 text-[13px] font-semibold text-slate-700">Fare change history</h3>{historyQuery.data.map((item) => <p key={item.id} className="text-[12px] text-slate-600">{formatDate(item.effectiveDate)} · {formatCurrency(item.oldAmount)} → {formatCurrency(item.newAmount)} · {item.remarks}</p>)}</div> : null}
              </>
            )}
          </div>
        </Card>
      </>
    ) : section === "assign" ? (
      <Card className="mt-5">
        <div className="px-5 py-4">
          <h2 className="mb-1 text-[16px] font-semibold text-slate-900">Assign route to students</h2>
          <p className="mb-4 text-[12px] text-slate-500">Select multiple students. The route is assigned to each student's active enrollment. Route fares set above will automatically apply to students based on their assigned route.</p>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Find students"><Input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Name or admission number" /></Field>
            <Field label="Route"><Select value={assignmentRoute} onChange={(e) => setAssignmentRoute(e.target.value)}><option value="">Select route</option>{routes.filter((route) => route.isActive).map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</Select></Field>
          </div>
          {eligibleStudents.length ? (
            <div className="my-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {eligibleStudents.map(({ student }, index) => {
                const assigned = candidateAssignments[index]?.data?.find((item) => !item.endDate)
                const assignedRouteName = routes.find((route) => route.id === assigned?.routeId)?.name ?? (assigned ? `Route ${assigned.routeId}` : "")
                const selected = selectedStudents.includes(student.id)
                return (
                  <div key={student.id} className="px-3 py-2">
                    <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                      <input type="checkbox" checked={selected} disabled={candidateAssignments[index]?.isLoading} onChange={(e) => setSelectedStudents((ids) => e.target.checked ? [...ids, student.id] : ids.filter((id) => id !== student.id))} />
                      {student.name} · {student.admissionNumber}
                      {assigned ? <span className="ml-auto text-[11px] text-slate-500">Current route: {assignedRouteName}</span> : null}
                    </label>
                    {selected && assigned ? (
                      <div className="ml-6 mt-2 max-w-xl">
                        <Field label={`Reason for changing ${student.name}’s route`}>
                          <Textarea maxLength={1000} required value={changeReasons[student.id] ?? ""} onChange={(e) => setChangeReasons((reasons) => ({ ...reasons, [student.id]: e.target.value }))} placeholder="Why is this student changing routes?" />
                        </Field>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : assignStudentSearchQuery.data?.length ? (
            <p className="my-4 text-[13px] text-slate-500">No matching students have an active enrollment in the current academic year.</p>
          ) : null}
          {selectedStudents.length ? (
            <>
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <span className="pb-2 text-[13px] text-slate-600">{selectedStudents.length} selected</span>
                <Button
                  disabled={!assignmentRoute || assignMutation.isPending || selectedStudents.some((id) => { const index = eligibleStudents.findIndex((entry) => entry.student.id === id); const query = candidateAssignments[index]; return !query || query.isLoading || Boolean(query.data?.some((item) => !item.endDate) && !changeReasons[id]?.trim()) })}
                  onClick={() => { setError(""); setAssignmentError(""); setAssignmentSuccess(""); setReloadAfterAssignment(false); assignMutation.mutate() }}
                >
                  {assignMutation.isPending ? "Assigning..." : `Assign to ${selectedStudents.length} students`}
                </Button>
              </div>
              {assignmentSuccess ? <div className="mt-4"><Alert tone="success">{assignmentSuccess}{reloadAfterAssignment ? " The page will refresh shortly." : ""}</Alert></div> : null}
              {assignmentError ? <div className="mt-4"><Alert tone="error">{assignmentError}</Alert></div> : null}
            </>
          ) : null}
        </div>
      </Card>
    ) : (
      <Card>
        <div className="px-5 py-4">
          <h2 className="mb-4 text-[16px] font-semibold text-slate-900">Students by route</h2>
          <div className="mb-4 flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => { setRosterMode("route"); setRosterRouteId(""); setRosterSearch("") }}
                className={`px-3 py-1.5 text-[12px] font-medium transition-colors ${rosterMode === "route" ? "bg-teal-600 text-white rounded-md" : "text-slate-600 hover:bg-slate-50"}`}
              >
                View by route
              </button>
              <button
                type="button"
                onClick={() => { setRosterMode("search"); setRosterRouteId(""); setRosterSearch("") }}
                className={`px-3 py-1.5 text-[12px] font-medium transition-colors ${rosterMode === "search" ? "bg-teal-600 text-white rounded-md" : "text-slate-600 hover:bg-slate-50"}`}
              >
                View by search
              </button>
            </div>
          </div>
          {rosterMode === "route" ? (
            <div className="mb-4 max-w-sm">
              <Field label="Route"><Select value={rosterRouteId} onChange={(e) => setRosterRouteId(e.target.value)}><option value="">Select a route</option>{routes.map((route) => <option key={route.id} value={route.id}>{route.name}{route.isActive ? "" : " (inactive)"}</option>)}</Select></Field>
            </div>
          ) : (
            <div className="mb-4 max-w-sm">
              <Field label="Search students"><Input value={rosterSearch} onChange={(e) => setRosterSearch(e.target.value)} placeholder="Name, class, or contact..." className="relative z-20" /></Field>
            </div>
          )}
          {routeSelected ? routeStudentsQuery.isLoading : allStudentsQuery.isLoading ? <LoadingState label="Loading students..." /> : null}
          {routeSelected ? routeStudentsQuery.error instanceof Error : allStudentsQuery.error instanceof Error ? <Alert tone="error">{(routeSelected ? routeStudentsQuery : allStudentsQuery).error?.message ?? "Failed to load students"}</Alert> : null}
          {!routeSelected && rosterSearch.trim().length === 0 && rosterMode === "search" ? <EmptyState title="Search for any student">Type a name, class, or contact number above to find students.</EmptyState> : null}
          {!routeSelected && rosterRouteId.trim().length === 0 && rosterMode === "route" ? <EmptyState title="Choose a route">Select a route to see its currently assigned students.</EmptyState> : null}
          {routeSelected && !routeStudentsQuery.isLoading ? filteredRouteStudents.length ? (
            <Table>
              <THead>
                <Th>Student name</Th>
                <Th>Class name</Th>
                <Th>Father name</Th>
                <Th>Contact</Th>
                <Th>Address</Th>
              </THead>
              <TBody>
                {filteredRouteStudents.map((student) => (
                  <tr key={student.studentId}>
                    <Td><Link className="font-medium text-teal-800 hover:underline" to={`/students/${student.studentId}`}>{student.studentName}</Link></Td>
                    <Td>{student.className}</Td>
                    <Td>{student.fatherName}</Td>
                    <Td className="tnum">{student.contact}</Td>
                    <Td className="max-w-xs whitespace-normal">{student.address}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          ) : <EmptyState title="No students assigned">There are no current year students currently assigned to this route.</EmptyState> : null}
          {!routeSelected && rosterSearch.trim().length > 0 && !allStudentsQuery.isLoading ? filteredRouteStudents.length ? (
            <Table>
              <THead>
                <Th>Student name</Th>
                <Th>Class name</Th>
                <Th>Father name</Th>
                <Th>Contact</Th>
                <Th>Address</Th>
              </THead>
              <TBody>
                {filteredRouteStudents.map((student) => (
                  <tr key={student.studentId}>
                    <Td><Link className="font-medium text-teal-800 hover:underline" to={`/students/${student.studentId}`}>{student.studentName}</Link></Td>
                    <Td>{student.className}</Td>
                    <Td>{student.fatherName}</Td>
                    <Td className="tnum">{student.contact}</Td>
                    <Td className="max-w-xs whitespace-normal">{student.address}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          ) : <EmptyState title="No students found">No students match your search.</EmptyState> : null}
        </div>
      </Card>
    )}
  </div>
}
