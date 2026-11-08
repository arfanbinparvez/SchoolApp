import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info"

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  success: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  danger: "bg-rose-50 text-rose-800 ring-rose-200",
  info: "bg-teal-50 text-teal-800 ring-teal-200",
}

const dotStyles: Record<BadgeTone, string> = {
  neutral: "bg-slate-400",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  info: "bg-teal-600",
}

export function Badge({
  children,
  tone = "neutral",
  dot = false,
}: {
  children: ReactNode
  tone?: BadgeTone
  dot?: boolean
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset",
        toneStyles[tone],
      )}
    >
      {dot ? <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", dotStyles[tone])} /> : null}
      {children}
    </span>
  )
}

export function statusTone(status?: string | null): BadgeTone {
  const value = (status ?? "").toLowerCase()
  if (["active", "promoted", "paid", "success"].some((item) => value.includes(item))) return "success"
  if (["pending", "preview", "draft"].some((item) => value.includes(item))) return "warning"
  if (["inactive", "discontinued", "failed", "denied", "withdrawn"].some((item) => value.includes(item)))
    return "danger"
  return "neutral"
}
