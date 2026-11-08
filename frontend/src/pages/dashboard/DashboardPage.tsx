import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import { ChevronRight, UserPlus } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { Field, Select } from "@/components/ui/input"
import { Register, RegisterCell } from "@/components/ui/register"
import { getDashboardSummary, getFinanceDashboardSummary, listClasses, listYears } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { asBool, classTitle, formatDate, formatMoney, percent } from "@/lib/format"

export function DashboardPage() {
  const { recoveryKey, acknowledgeRecoveryKey } = useAuth()
  const navigate = useNavigate()
  const [preferredClassId, setPreferredClassId] = useState("")

  const dashboardQuery = useQuery({ queryKey: ["dashboard"], queryFn: getDashboardSummary })
  const financeQuery = useQuery({ queryKey: ["finance-dashboard"], queryFn: getFinanceDashboardSummary })
  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const currentYear = (yearsQuery.data ?? []).find((year) => asBool(year.isCurrent, year.current))
  const currentYearId = currentYear ? String(currentYear.id) : ""
  const classesQuery = useQuery({
    queryKey: ["classes", currentYearId],
    queryFn: () => listClasses(Number(currentYearId)),
    enabled: Boolean(currentYearId),
  })

  const dashboard = dashboardQuery.data
  const finance = financeQuery.data
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data])

  const defaultClassId = useMemo(() => {
    const firstActive = classes.find((item) => asBool(item.isActive, item.active)) ?? classes[0]
    return firstActive ? String(firstActive.id) : ""
  }, [classes])
  const selectedClassId = preferredClassId || defaultClassId

  const collectionRate = finance?.collectionRate ?? 0
  const outstandingShare = finance ? Math.max(0, 100 - collectionRate) : 0

  return (
    <div>
      <PageHeader
        title="Overview"
        actions={
          <>
            <Link
              to="/admissions"
              className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-teal-800 hover:bg-teal-50"
            >
              Admissions &amp; progression
              <ChevronRight aria-hidden className="h-3.5 w-3.5" />
            </Link>
            <Button onClick={() => navigate("/admissions")}>
              <UserPlus aria-hidden className="h-4 w-4" />
              New admission
            </Button>
          </>
        }
      />

      {recoveryKey ? (
        <div className="mb-4">
          <Alert tone="warning" title="Save your recovery key">
            <p className="mt-1 break-all font-mono text-[12px]">{recoveryKey}</p>
            <p className="mt-1.5">This key is shown only once after setup.</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => navigator.clipboard.writeText(recoveryKey)}>
                Copy key
              </Button>
              <Button size="sm" variant="outline" onClick={acknowledgeRecoveryKey}>
                I have saved it
              </Button>
            </div>
          </Alert>
        </div>
      ) : null}

      {dashboardQuery.error instanceof Error ? <Alert tone="error">{dashboardQuery.error.message}</Alert> : null}

      {dashboardQuery.isLoading ? (
        <LoadingState label="Loading school counts..." />
      ) : (
        <div className="space-y-4">
          <Register columns={3}>
            <RegisterCell label="Total Active Students" value={dashboard?.activeStudents ?? 0} />
            <RegisterCell label="Families" value={dashboard?.totalFamilies ?? 0} />
            <RegisterCell label="Classes" value={dashboard?.totalClasses ?? 0} />
          </Register>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1fr)]">
            <Card className="p-4">
              <h2 className="text-[13px] font-semibold text-slate-900">Academic work</h2>

              <dl className="mt-3 space-y-2 text-[12px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Current academic year</dt>
                  <dd className="tnum font-medium text-slate-900">{currentYear?.name ?? "Not set"}</dd>
                </div>
              </dl>

              <div className="mt-3">
                <Field label="Class">
                  <Select
                    aria-label="Class"
                    value={selectedClassId}
                    onChange={(event) => setPreferredClassId(event.target.value)}
                    disabled={classes.length === 0}
                  >
                    {classes.length === 0 ? <option value="">No classes yet</option> : null}
                    {classes.map((item) => (
                      <option key={item.id} value={item.id}>
                        {classTitle(item.grade, item.section)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Button
                variant="outline"
                className="mt-3 w-full"
                disabled={!selectedClassId}
                onClick={() => navigate(`/classes/${selectedClassId}${currentYearId ? `?yearId=${currentYearId}` : ""}`)}
              >
                Open roster
              </Button>

              {currentYear ? (
                <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[12px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Year starts</dt>
                    <dd className="tnum font-medium text-slate-800">{formatDate(currentYear.startDate)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Year ends</dt>
                    <dd className="tnum font-medium text-slate-800">{formatDate(currentYear.endDate)}</dd>
                  </div>
                </dl>
              ) : null}
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[13px] font-semibold text-slate-900">Finance</h2>
                <Link to="/finance" className="inline-flex items-center gap-1 text-[12px] font-medium text-teal-800 hover:underline">
                  Fee collection
                  <ChevronRight aria-hidden className="h-3.5 w-3.5" />
                </Link>
              </div>

              {financeQuery.error instanceof Error ? (
                <div className="mt-3">
                  <Alert tone="warning">Finance summary unavailable: {financeQuery.error.message}</Alert>
                </div>
              ) : (
                <>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                <div>
                  <dt className="text-[12px] text-slate-500">Total amount</dt>
                  <dd className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-slate-900">
                    {finance ? (
                      <button
                        type="button"
                        onClick={() => navigate("/finance/dashboard-breakdown?metric=charges&label=Total%20charges")}
                        className="text-teal-800 underline-offset-4 hover:underline cursor-pointer"
                      >
                        {formatMoney(finance.totalCharges)}
                      </button>
                    ) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-slate-500">Collected</dt>
                  <dd className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-slate-900">
                    {finance ? (
                      <button
                        type="button"
                        onClick={() => navigate("/finance/dashboard-breakdown?metric=payments&label=Collected")}
                        className="text-teal-800 underline-offset-4 hover:underline cursor-pointer"
                      >
                        {formatMoney(finance.totalPayments)}
                      </button>
                    ) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-slate-500">Concessions</dt>
                  <dd className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-slate-900">
                    {finance ? (
                      <button
                        type="button"
                        onClick={() => navigate("/finance/dashboard-breakdown?metric=concessions&label=Concessions")}
                        className="text-teal-800 underline-offset-4 hover:underline cursor-pointer"
                      >
                        {formatMoney(finance.totalConcessions)}
                      </button>
                    ) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-slate-500">Outstanding</dt>
                  <dd className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-slate-900">
                    {finance ? (
                      <button
                        type="button"
                        onClick={() => navigate("/finance/dashboard-breakdown?metric=outstanding&label=Outstanding")}
                        className="text-teal-800 underline-offset-4 hover:underline cursor-pointer"
                      >
                        {formatMoney(finance.outstandingDues)}
                      </button>
                    ) : "—"}
                  </dd>
                </div>
                    <div>
                      <dt className="text-[12px] text-slate-500">Settled rate</dt>
                      <dd className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-slate-900">
                        {finance ? percent(collectionRate) : "—"}
                      </dd>
                      <dd className="text-[10px] text-slate-500">Payments plus concessions</dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-teal-700" style={{ width: `${collectionRate}%` }} />
                    <div className="h-full bg-amber-400" style={{ width: `${outstandingShare}%` }} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="tnum">Settled {percent(collectionRate)}</span>
                    <span className="tnum">Outstanding {percent(outstandingShare)}</span>
                  </div>
                </>
              )}
            </Card>
          </div>

          <Card className="p-0">
            <CardHeader
              title="Classes"
              aside={
                <Link
                  to={`/class-roster${currentYearId ? `?yearId=${currentYearId}` : ""}`}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-teal-800 hover:underline"
                >
                  {currentYear ? currentYear.name : "All years"}
                  <ChevronRight aria-hidden className="h-3.5 w-3.5" />
                </Link>
              }
            />
            {classes.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-slate-500">No classes have been created yet.</p>
            ) : (
              <ul className="grid grid-cols-3 [&>li:nth-last-child(-n+3)]:border-b-0 sm:grid-cols-6 sm:[&>li:nth-last-child(-n+6)]:border-b-0">
                {classes.map((item) => (
                  <li key={item.id} className="border-b border-slate-100">
                    <Link
                      to={`/classes/${item.id}${currentYearId ? `?yearId=${currentYearId}` : ""}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-50"
                    >
                      <span className="truncate">{classTitle(item.grade, null)}</span>
                      <span className="text-[12px] font-medium text-slate-400">{item.section ?? "—"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

    </div>
  )
}
