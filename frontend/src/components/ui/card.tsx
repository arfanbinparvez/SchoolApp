import { cn } from "@/lib/utils"
import type { HTMLAttributes, ReactNode } from "react"

/** A bordered surface. Panels that own a header/footer pass p-0 and pad their own regions. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_-12px_rgba(13,148,136,0.15)]", className)} {...props} />
}

export function CardHeader({
  title,
  aside,
  className,
}: {
  title: ReactNode
  aside?: ReactNode
  className?: string
}) {
  return (
    <header
      className={cn("flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3", className)}
    >
      <h2 className="text-[13px] font-semibold text-slate-900">{title}</h2>
      {aside}
    </header>
  )
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint?: string
}) {
  return (
    <Card className="p-4">
      <p className="text-[12px] font-medium text-slate-500">{label}</p>
      <p className="tnum mt-1 text-[22px] font-semibold leading-7 tracking-tight text-slate-900">{value}</p>
      {hint ? <p className="mt-1 text-[12px] text-slate-500">{hint}</p> : null}
    </Card>
  )
}
