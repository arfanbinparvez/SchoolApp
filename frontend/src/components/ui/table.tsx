import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Data table surface. The wrapper owns the border, the scroll region and the
 * footer strip, so a table is always one bordered unit.
 */
export function Table({
  children,
  className,
  tableClassName,
  footer,
}: {
  children: ReactNode
  className?: string
  tableClassName?: string
  footer?: ReactNode
}) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]", className)}>
      <div className="scrollbar-slim overflow-x-auto">
        <table className={cn("w-full min-w-full text-left text-[13px]", tableClassName)}>{children}</table>
      </div>
      {footer ? <TableFooter>{footer}</TableFooter> : null}
    </div>
  )
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="bg-gradient-to-b from-slate-50 to-slate-50/60">
      <tr className="border-b border-slate-200">{children}</tr>
    </thead>
  )
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-slate-100">{children}</tbody>
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={cn(
        "whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500",
        className,
      )}
    >
      {children}
    </th>
  )
}

export function Td({
  children,
  className,
  colSpan,
}: {
  children: ReactNode
  className?: string
  colSpan?: number
}) {
  return (
    <td colSpan={colSpan} className={cn("px-3 py-2.5 align-middle text-slate-700", className)}>
      {children}
    </td>
  )
}

function TableFooter({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-2">
      {children}
    </div>
  )
}
