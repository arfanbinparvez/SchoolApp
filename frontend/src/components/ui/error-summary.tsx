import { cn } from "@/lib/utils"

export type ErrorItem = {
  /** Field key, also used to find and focus the input. */
  field: string
  /** Column or field name as the user sees it. */
  label: string
  message: string
}

/**
 * Sits above a data region and never scrolls horizontally, so a failing
 * cell that is off-screen is still reported here.
 */
export function ErrorSummary({
  title,
  errors,
  onSelect,
  className,
}: {
  title: string
  errors: ErrorItem[]
  onSelect?: (field: string) => void
  className?: string
}) {
  if (errors.length === 0) return null

  return (
    <div
      role="alert"
      className={cn("flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3", className)}
    >
      <span aria-hidden className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-rose-500" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-rose-900">
          {title}
          <span className="tnum rounded-full bg-rose-100 px-1.5 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-inset ring-rose-200">
            {errors.length} {errors.length === 1 ? "field" : "fields"}
          </span>
        </p>
        <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[12px] leading-4 text-rose-800">
          {errors.map((error) => (
            <li key={error.field}>
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(error.field)}
                  className="text-left underline-offset-2 hover:underline"
                >
                  <span className="font-semibold">{error.label}</span> {error.message}
                </button>
              ) : (
                <span>
                  <span className="font-semibold">{error.label}</span> {error.message}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
