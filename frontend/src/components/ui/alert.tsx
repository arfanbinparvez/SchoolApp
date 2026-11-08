import type { ReactNode } from "react"
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"

type Tone = "info" | "error" | "success" | "warning"

const toneClasses: Record<Tone, string> = {
  info: "border-sky-200 bg-sky-50 text-sky-900",
  error: "border-rose-200 bg-rose-50 text-rose-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
}

const toneIcons: Record<Tone, typeof Info> = {
  info: Info,
  error: XCircle,
  success: CheckCircle2,
  warning: AlertTriangle,
}

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: Tone
  title?: string
  children: ReactNode
}) {
  const Icon = toneIcons[tone]
  return (
    <div
      className={cn("flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px]", toneClasses[tone])}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={cn(title && "mt-1", "break-words")}>{children}</div>
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
      <p className="text-[13px] font-semibold text-slate-800">{title}</p>
      {children ? <p className="mx-auto mt-1.5 max-w-md text-[13px] text-slate-500">{children}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-10 text-[13px] text-slate-600">
      <Loader2 aria-hidden className="h-4 w-4 animate-spin text-teal-700" />
      {label}
    </div>
  )
}
