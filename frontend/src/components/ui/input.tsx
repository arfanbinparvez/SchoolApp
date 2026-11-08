import { ChevronDown, Calendar } from "lucide-react"
import { cn } from "@/lib/utils"
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react"
import ReactDatePicker from "react-datepicker"
import "react-datepicker/dist/react-datepicker.css"

export const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[13px] text-slate-900 shadow-xs outline-hidden transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10 disabled:cursor-not-allowed disabled:bg-slate-50"

export const invalidFieldClass =
  "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"

/** Validation state shared by the text-entry primitives. */
type FieldStatus = { error?: string }

export function Input({
  className,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldStatus) {
  return (
    <input
      aria-invalid={props["aria-invalid"] ?? (error ? true : undefined)}
      className={cn(fieldClass, error && invalidFieldClass, className)}
      {...props}
    />
  )
}

function toJsDate(isoDate: string): Date | null {
  if (!isoDate) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return null
  const [, year, month, day] = match
  return new Date(Number(year), Number(month) - 1, Number(day))
}

function toIsoDate(date: Date | null): string {
  if (!date) return ""
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

// The props this wrapper forwards to react-datepicker are declared explicitly.
// react-datepicker types the ARIA booleans as strings ("true"/"false") while React
// types them as Booleanish, so a blind spread of input attributes does not type-check.
type DateInputProps = {
  value: string
  onChange: (isoDate: string) => void
  id?: string
  name?: string
  className?: string
  placeholder?: string
  disabled?: boolean
  required?: boolean
  /** Validation state; also reachable through a caller-supplied `aria-invalid`. */
  error?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}

export function DateInput(props: DateInputProps) {
  return <DateInputField key={props.value} {...props} />
}

function DateInputField({
  value,
  onChange,
  className,
  id,
  name,
  placeholder,
  disabled,
  required,
  error,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
}: DateInputProps) {
  const selectedDate = toJsDate(value)

  const handleChange = (date: Date | null) => {
    if (date) {
      onChange(toIsoDate(date))
    } else {
      onChange("")
    }
  }

  const invalid = Boolean(error) || Boolean(ariaInvalid)

  return (
    <div className="relative">
      <ReactDatePicker
        selected={selectedDate}
        onChange={handleChange}
        dateFormat="dd/MM/yyyy"
        placeholderText={placeholder || "dd/mm/yyyy"}
        aria-invalid={invalid ? "true" : undefined}
        aria-describedby={ariaDescribedBy}
        className={cn(fieldClass, "tnum", invalid && invalidFieldClass, className)}
        showMonthDropdown
        showYearDropdown
        dropdownMode="select"
        id={id}
        name={name}
        disabled={disabled}
        required={required}
        // Render the calendar popper with a fixed positioning strategy so it is
        // never clipped by overflow ancestors (e.g. the SidePanel scroll
        // container) and always appears fully visible next to the input.
        popperProps={{ strategy: "fixed" }}
      />
      <Calendar className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  )
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select className={cn(fieldClass, "appearance-none pr-8", className)} {...props}>
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
      />
    </span>
  )
}

export function Textarea({
  className,
  error,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldStatus) {
  return (
    <textarea
      aria-invalid={props["aria-invalid"] ?? (error ? true : undefined)}
      className={cn(fieldClass, "min-h-20 resize-y", error && invalidFieldClass, className)}
      {...props}
    />
  )
}

export function Field({
  label,
  hint,
  error,
  required,
  htmlFor,
  icon,
  className,
  children,
}: {
  label: string
  hint?: string
  error?: string
  required?: boolean
  htmlFor?: string
  icon?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <label className={cn("block space-y-1.5", className)} htmlFor={htmlFor}>
      <span className="text-[13px] font-medium text-slate-700 flex items-center gap-2">
        {icon ? <span className="shrink-0 text-slate-500">{icon}</span> : null}
        {label}
        {required ? (
          <span aria-hidden className="ml-0.5 text-rose-500">
            *
          </span>
        ) : null}
      </span>
      {children}
      {hint && !error ? <span className="block text-[12px] text-slate-500">{hint}</span> : null}
      {error ? <span className="block text-[12px] font-medium text-rose-700">{error}</span> : null}
    </label>
  )
}
