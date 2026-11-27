import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import {
  Banknote,
  BookOpen,
  ChevronRight,
  CreditCard,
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
  Tag,
  Users,
  X,
  type LucideIcon,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { getSchoolProfile } from "@/lib/api"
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
        { to: "/finance/fee-kinds", label: "Fee types", icon: CreditCard },
        { to: "/finance/fee-structures", label: "Fee structures", icon: FileText },
        { to: "/finance/concessions", label: "Concessions", icon: Tag },
        { to: "/transport", label: "Transport", icon: BusFront },
        { to: "/reports", label: "Reports", icon: FileText },
      ],
    },
  {
    label: "Administration",
    items: [{ to: "/settings", label: "Settings", icon: SettingsIcon }],
  },
]

const workflowRoutes = ["/admissions", "/admissions/internal-movement", "/promotions", "/students/pass-out"]
const workflowTabs = [
  { to: "/admissions", label: "Admissions" },
  { to: "/admissions/internal-movement", label: "Internal movement" },
  { to: "/promotions", label: "Promotions" },
]

const financeTabs = [
  { to: "/finance", label: "Fee collection" },
  { to: "/finance/fee-statement", label: "Fee statement" },
  { to: "/finance/previous-balance", label: "Previous balance" },
]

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
  const profileQuery = useQuery({ queryKey: ["school-profile"], queryFn: getSchoolProfile, staleTime: 60_000 })
  const school = {
    name: profileQuery.data?.schoolName?.trim() || "School Record Management System",
    location: profileQuery.data?.address?.trim() || "",
  }

  if (!user) return null

  const showWorkflowTabs = workflowRoutes.some((route) => pathname.startsWith(route))
  const showFinanceTabs = pathname === "/finance" || pathname.startsWith("/finance/fee-statement") || pathname.startsWith("/finance/previous-balance")

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-teal-50/50 text-slate-900">
      <div className="lg:flex">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200/80 bg-gradient-to-b from-white via-slate-50/60 to-teal-50/40 shadow-[4px_0_24px_-12px_rgba(13,148,136,0.25)] transition-[transform,width] duration-200",
            "lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
            collapsed ? "lg:w-16" : "lg:w-52",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
          aria-label="Main navigation"
        >
          <div className={cn("flex items-center gap-2.5 px-3 pb-2 pt-4", collapsed && "lg:justify-center lg:px-2")}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-teal-600 to-teal-800 text-[11px] font-bold text-white shadow-sm ring-1 ring-teal-700/20">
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
                    "px-2 pb-1.5 pt-5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400",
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
                        "group relative mt-1 flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-[13px] leading-snug transition-all duration-150",
                        collapsed && "lg:justify-center lg:px-0",
                        isActive
                          ? "bg-gradient-to-r from-teal-600 to-teal-500 font-semibold text-white shadow-md shadow-teal-600/25"
                          : "font-medium text-slate-600 hover:bg-white hover:text-teal-800 hover:shadow-sm",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          aria-hidden
                          className={cn(
                            "h-[16px] w-[16px] shrink-0 transition-colors",
                            isActive ? "text-white" : "text-slate-400 group-hover:text-teal-600",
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

          <div className={cn("border-t border-slate-200/80 bg-white/60 px-3 py-3", collapsed && "lg:px-1")}>
            <div className={cn("flex items-center gap-2.5", collapsed && "lg:justify-center")}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal-500 to-teal-700 text-[10px] font-bold text-white shadow-sm">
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
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
                  const isActive = pathname === tab.to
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
                        "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors border",
                        isActive
                          ? "bg-teal-100 border-teal-300 text-teal-800 font-semibold shadow-sm"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-transparent",
                      )}>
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
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[26px] font-bold leading-8 tracking-[-0.02em] text-slate-900">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-[13px] leading-5 text-slate-500">{description}</p> : null}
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
