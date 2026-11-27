import { cn } from "@/lib/utils"

export function Toggle({
  checked,
  onCheckedChange,
  label,
  disabled,
  className,
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label?: string
  disabled?: boolean
  className?: string
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <button
        role="switch"
        aria-checked={checked}
        type="button"
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          "relative inline-flex h-4 w-8 items-center rounded-full transition-colors duration-200",
          checked ? "bg-teal-600" : "bg-slate-200",
          disabled ? "opacity-50 pointer-events-none" : "",
        )}
      >
        <span
          className={cn(
            "block h-3 w-3 rounded-full bg-white shadow transform transition-transform duration-200",
            checked ? "translate-x-5" : "translate-x-0.5",
          )}
        />
      </button>
      {label ? <span className={cn("text-[12px] font-medium", disabled ? "text-slate-400" : "text-slate-700")}>{label}</span> : null}
    </span>
  )
}
