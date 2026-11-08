import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * A shared surface for a set of comparable figures. Replaces a wall of
 * individual stat cards: one border, dividing rules, no nesting.
 */
export function Register({
  children,
  columns = 4,
  className,
}: {
  children: ReactNode
  columns?: 2 | 3 | 4
  className?: string
}) {
  const columnClass = {
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-3",
    4: "sm:grid-cols-4",
  }[columns]

  return (
    <dl
      className={cn(
        "grid grid-cols-2 divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white sm:divide-x",
        columnClass,
        className,
      )}
    >
      {children}
    </dl>
  )
}

export function RegisterCell({
  label,
  value,
  icon,
  hint,
}: {
  label: string
  value: ReactNode
  icon?: ReactNode
  hint?: string
}) {
  return (
    <div className="border-t border-slate-200 px-4 py-3 first:border-t-0 sm:border-t-0">
      <div className="flex items-center gap-2">
        {icon ? <span className="shrink-0">{icon}</span> : null}
        <dt className="text-[12px] font-medium text-slate-500">{label}</dt>
      </div>
      <dd className="tnum mt-1 text-[22px] font-semibold leading-7 tracking-tight text-slate-900">{value}</dd>
      {hint ? <p className="mt-1 text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  )
}
