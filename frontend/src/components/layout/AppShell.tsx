import { useEffect, useState, type ReactNode } from "react"
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import {
  Banknote,
  BookOpen,
  ChevronRight,
  FileText,
  GraduationCap,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  BusFront,
  PanelLeftClose,
  PanelLeftOpen,
  Settings as SettingsIcon,
  SkipForward,
  Users,
  X,
  type LucideIcon,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { formatRoleLabel } from "@/lib/format"
import { cn } from "@/lib/utils"

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean }
type NavGroup = { label: string; items: NavItem[] }

const navGroups: NavGroup[] = [
  {
    label: "Office",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/students", label: "Students", icon: Users, end: true },
    ],
  },
  {
    label: "Academic operations",
    items: [
      { to: "/admissions", label: "Admissions & progression", icon: GraduationCap },
      { to: "/classes", label: "Academic year", icon: BookOpen },
      { to: "/class-roster", label: "Class roster", icon: List },
      { to: "/students/discontinued", label: "Discontinued students", icon: SkipForward },
      { to: "/students/pass-out", label: "Pass out", icon: GraduationCap },
    ],
  },
  {
    label: "Accounts",
    items: [
      { to: "/finance", label: "Finance", icon: Banknote, end: true },
      { to: "/transport", label: "Transport", icon: BusFront },
      { to: "/reports", label: "Reports", icon: FileText },
    ],
  },
  {
    label: "Administration",
    items: [{ to: "/settings", label: "Settings", icon: SettingsIcon }],
  },
]

const workflowRoutes = ["/admissions", "/promotions", "/students/pass-out"]
const workflowTabs = [
  { to: "/admissions", label: "Admissions" },
  { to: "/promotions", label: "Promotions" },
]

const financeRoutes = [
  "/finance",
  "/finance/fee-kinds",
  "/finance/fee-structures",
  "/finance/concessions",
  "/finance/fee-statement",
  "/finance/fee-payments",
]
const financeTabs = [
  { to: "/finance", label: "Fee collection" },
  { to: "/finance/fee-statement", label: "Fee statement" },
  { to: "/finance/fee-kinds", label: "Fee types" },
  { to: "/finance/fee-structures", label: "Fee structures" },
  { to: "/finance/concessions", label: "Concessions" },
]

const PROFILE_KEY = "schoolapp.profile"

function readSchoolIdentity() {
  const fallback = { name: "SchoolApp", location: "" }
  try {
    const stored = localStorage.getItem(PROFILE_KEY)
    if (!stored) return fallback
    const parsed = JSON.parse(stored) as { schoolName?: string; location?: string }
    return {
      name: parsed.schoolName?.trim() || fallback.name,
      location: parsed.location?.trim() || "",
    }
  } catch {
    return fallback
  }
}

function initialsOf(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
  return letters || "S"
}

export function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [school, setSchool] = useState(readSchoolIdentity)

  useEffect(() => {
    const syncProfile = () => setSchool(readSchoolIdentity())
    window.addEventListener("schoolapp:profile-updated", syncProfile)
    return () => window.removeEventListener("schoolapp:profile-updated", syncProfile)
  }, [])

  if (!user) return null

  const showWorkflowTabs = workflowRoutes.some((route) => pathname.startsWith(route))
  const showFinanceTabs = financeRoutes.some((route) => pathname.startsWith(route))

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="lg:flex">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-[transform,width] duration-200",
            "lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
            collapsed ? "lg:w-16" : "lg:w-52",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
          aria-label="Main navigation"
        >
          <div className={cn("flex items-center gap-2.5 px-3 pb-2 pt-4", collapsed && "lg:justify-center lg:px-2")}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-800 text-[11px] font-semibold text-white">
              {initialsOf(school.name)}
            </span>
            <span className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
              <span className="block truncate text-[13px] font-semibold leading-5 text-slate-900">
                {school.name}
              </span>
              <span className="block truncate text-[11px] leading-4 text-slate-500">
                {school.location || "School office"}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((current) => !current)}
              aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
              aria-expanded={!collapsed}
              className={cn(
                "hidden h-8 w-8 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:grid",
                collapsed && "lg:hidden",
              )}
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand navigation"
              className="mx-auto mb-1 hidden h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:grid"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : null}

          <nav className="scrollbar-slim flex-1 overflow-y-auto px-2 pb-3">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p
                  className={cn(
                    "px-2 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400",
                    collapsed && "lg:hidden",
                  )}
                >
                  {group.label}
                </p>
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        "mt-0.5 flex min-h-9 items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] leading-snug transition-colors",
                        collapsed && "lg:justify-center lg:px-0",
                        isActive
                          ? "bg-teal-50 font-semibold text-teal-900"
                          : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          aria-hidden
                          className={cn(
                            "h-[15px] w-[15px] shrink-0",
                            isActive ? "text-teal-700" : "text-slate-400",
                          )}
                        />
                        <span className={cn("min-w-0 flex-1 whitespace-normal", collapsed && "lg:hidden")}>
                          {item.label}
                        </span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className={cn("border-t border-slate-200 px-3 py-2.5", collapsed && "lg:px-1")}>
            <div className={cn("flex items-center gap-2.5", collapsed && "lg:justify-center")}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600">
                {initialsOf(user.fullName)}
              </span>
              <span className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
                <span className="block truncate text-[12px] font-medium leading-4 text-slate-900">
                  {user.fullName}
                </span>
                <span className="block truncate text-[10px] leading-4 text-slate-500">
                  {formatRoleLabel(user.roleName)}
                </span>
              </span>
              <button
                type="button"
                onClick={async () => {
                  await logout()
                  navigate("/login")
                }}
                aria-label="Log out"
                title="Log out"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {mobileOpen ? (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          />
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600"
            >
              <Menu className="h-4 w-4" />
            </button>
            <p className="truncate text-[13px] font-semibold text-slate-900">{school.name}</p>
          </header>

          <main className="min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-5">
            {showWorkflowTabs ? (
              <div className="mb-4 flex items-center gap-1 border-b border-slate-200 pb-2">
                {workflowTabs.map((tab) => {
                  const isActive = pathname.startsWith(tab.to)
                  return (
                    <NavLink
                      key={tab.to}
                      to={tab.to}
                      className={cn(
                        "rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                        isActive
                          ? "bg-teal-50 font-semibold text-teal-900"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                      )}
                    >
                      {tab.label}
                    </NavLink>
                  )
                })}
              </div>
            ) : null}
            {showFinanceTabs ? (
              <div className="mb-4 flex items-center gap-1 border-b border-slate-200 pb-2">
                {financeTabs.map((tab) => {
                  const isActive = pathname.startsWith(tab.to)
                  return (
                    <NavLink
                      key={tab.to}
                      to={tab.to}
                      className={cn(
                        "rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                        isActive
                          ? "bg-teal-50 font-semibold text-teal-900"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                      )}
                    >
                      {tab.label}
                    </NavLink>
                  )
                })}
              </div>
            ) : null}

            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  /** Kept for backwards compatibility; no longer rendered. */
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.01em] text-slate-900">{title}</h1>
        {description ? <p className="mt-0.5 max-w-2xl text-[12px] leading-4 text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function WorkflowLink({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-teal-800 hover:bg-teal-50"
    >
      {label}
      <ChevronRight aria-hidden className="h-3.5 w-3.5" />
    </NavLink>
  )
}
