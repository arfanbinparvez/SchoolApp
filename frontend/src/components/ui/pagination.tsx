import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "./button"

export function Pagination({
  page,
  totalPages,
  hasNext,
  onNext,
  onPrev,
  disabled,
}: {
  page: number
  totalPages?: number
  hasNext: boolean
  onNext: () => void
  onPrev: () => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[12px] text-slate-600">
      <Button
        variant="outline"
        size="sm"
        onClick={onPrev}
        disabled={disabled || page <= 1}
        className="px-2"
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
        <span className="ml-1">Prev</span>
      </Button>

      <span className="tnum font-medium text-slate-700">
        Page {page}{totalPages ? ` of ${totalPages}` : ""}
      </span>

      <Button
        variant="outline"
        size="sm"
        onClick={onNext}
        disabled={disabled || !hasNext}
        className="px-2"
      >
        <span className="mr-1">Next</span>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
      </Button>
    </div>
  )
}
