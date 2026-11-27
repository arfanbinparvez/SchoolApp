import { useMemo, useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { ChevronRight, Building2, UserPlus, Sun, Moon, Clock, Users, GraduationCap, BookOpen, CreditCard } from "lucide-react"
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
  const { recoveryKey, acknowledgeRecoveryKey, user } = useAuth()
  const navigate = useNavigate()
  const [preferredClassId, setPreferredClassId] = useState("")

  const hour = new Date().getHours()
  const greeting = hour < 12 ? "Good morning!" : hour < 18 ? "Good afternoon!" : "Good evening!"
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  const sessionStatus = hour >= 7 && hour < 17 ? "Session active" : "After hours"

  const dashboardQuery = useQuery({ queryKey: ["dashboard"], queryFn: getDashboardSummary })
  const financeQuery = useQuery({
    queryKey: ["finance-dashboard"],
    queryFn: () => getFinanceDashboardSummary(),
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  })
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

      <div className="space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card className="p-0 relative overflow-hidden border border-slate-200 rounded-xl bg-gradient-to-b from-teal-50 to-white border-teal-100">
            <div className="absolute inset-0 opacity-10 pointer-events-none">
              <div className="absolute -top-8 -right-8 w-32 h-32 bg-teal-200 rounded-full blur-2xl" />
            </div>
            <div className="relative z-10 flex items-center gap-4 px-5 py-4 border-b border-teal-100">
              <div className="shrink-0 p-1.5 rounded-lg">
                <motion.div
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                >
                  {hour < 18 ? (
                    <Sun aria-hidden className="h-8 w-8 text-orange-500 drop-shadow-[0_0_6px_rgba(234,88,12,0.5)]" />
                  ) : (
                    <Moon aria-hidden className="h-8 w-8 text-slate-400 drop-shadow-[0_0_8px_rgba(148,163,184,0.6)]" />
                  )}
                </motion.div>
              </div>
              <div className="flex-1">
                <p className="text-[12px] font-medium text-slate-500">{greeting}</p>
                <h1 className="text-xl font-semibold text-slate-900 leading-6">
                  {user?.fullName ? `Welcome back, ${user.fullName}` : "Welcome back"}
                </h1>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-[11px] font-medium text-slate-400">{sessionStatus}</span>
                <div className="flex items-center gap-1">
                  <Clock aria-hidden className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-[13px] font-mono text-slate-700">{timeStr}</span>
                </div>
              </div>
            </div>
            <div className="relative z-10 px-5 py-3 text-[13px] text-slate-600">
              I&apos;ve got you covered!
            </div>
          </Card>
        </motion.div>

        <Card className="p-0 border border-slate-200 rounded-xl">
          <CardHeader
            title="School overview"
            aside={
              <span className="text-[11px] font-medium text-slate-500">
                Current year: {currentYear?.name ?? "Not set"}
              </span>
            }
            className="border-b border-slate-100"
          />
          <Register columns={3}>
            <RegisterCell
              label="Total active students"
              value={dashboard?.activeStudents ?? 0}
              icon={<Users className="h-4 w-4 text-teal-600" />}
              hint="Students with an active enrollment this year"
            />
            <RegisterCell
              label="Families"
              value={dashboard?.totalFamilies ?? 0}
              icon={<UserPlus className="h-4 w-4 text-teal-600" />}
              hint="Unique families with at least one enrolled student"
            />
            <RegisterCell
              label="Classes"
              value={dashboard?.totalClasses ?? 0}
              icon={<GraduationCap className="h-4 w-4 text-teal-600" />}
              hint="Active classes in the current academic year"
            />
          </Register>
        </Card>

        {recoveryKey ? (
          <div className="mb-0">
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
          <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1fr)]">
              <Card className="p-4 border border-slate-200 rounded-xl">
                <h2 className="flex items-center gap-2 text-[13px] font-semibold text-slate-900">
                  <BookOpen className="h-4 w-4 text-teal-600" /> Academic work
                </h2>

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
                  className="mt-3 w-full bg-teal-100 text-teal-800 shadow-xs hover:bg-teal-200 hover:text-teal-900"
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

              <Card className="p-4 border border-slate-200 rounded-xl">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-[13px] font-semibold text-slate-900">
                    <CreditCard className="h-4 w-4 text-teal-600" /> Finance
                  </h2>
                  <Button
                  size="sm"
                  variant="default"
                  onClick={() => navigate("/finance")}
                  className="flex items-center gap-1"
                >
                  Fee collection
                  <ChevronRight aria-hidden className="h-3.5 w-3.5" />
                </Button>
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
                  {finance?.previousBalanceOutstanding && finance.previousBalanceOutstanding > 0 ? (
                    <div>
                      <dt className="text-[12px] text-slate-500">Previous balance</dt>
                      <dd className="tnum mt-0.5 text-[17px] font-semibold leading-6 text-slate-900">
                        <button
                          type="button"
                          onClick={() => navigate("/finance/dashboard-breakdown?metric=previous_balance&label=Previous%20balance")}
                          className="text-teal-800 underline-offset-4 hover:underline cursor-pointer"
                        >
                          {formatMoney(finance.previousBalanceOutstanding)}
                        </button>
                      </dd>
                      <dd className="text-[10px] text-slate-500">Carried from manual records</dd>
                    </div>
                  ) : null}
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

            <Card className="p-0 border border-slate-200 rounded-xl">
              <CardHeader
                title={
                  <>
                    <Building2 className="h-4 w-4 mr-2 text-teal-600" /> Classes
                  </>
                }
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
              <ul className="grid gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {classes.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={`/classes/${item.id}${currentYearId ? `?yearId=${currentYearId}` : ""}`}
                      className="flex items-center justify-between gap-2 px-3 py-3 text-[13px] text-slate-700 rounded-xl border border-transparent bg-white/50 transition-all group"
                    >
                      <div className="flex-1 min-w-0">
                        <span className="block truncate text-slate-700 group-hover:text-teal-800 font-medium">
                          {classTitle(item.grade, null)}
                        </span>
                        {item.section ? (
                          <span className="block text-[11px] font-medium text-slate-400 mt-0.5">{item.section}</span>
                        ) : null}
                      </div>
                      <ChevronRight aria-hidden className="h-3.5 w-3.5 text-slate-300 group-hover:text-teal-500 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            </Card>
          </>
        )}
      </div>

    </div>
  )
}
