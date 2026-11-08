import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, Plus } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field, Input, Select } from "@/components/ui/input"
import { createClass, listYears } from "@/lib/api"
import { asBool } from "@/lib/format"

export function NewClassPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const [yearId, setYearId] = useState(searchParams.get("yearId") ?? "")
  const [grade, setGrade] = useState("")
  const [section, setSection] = useState("")
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (yearId || !yearsQuery.data?.length) return
    const currentYear = yearsQuery.data.find((year) => asBool(year.isCurrent, year.current))
    setYearId(String(currentYear?.id ?? yearsQuery.data[0].id))
  }, [yearId, yearsQuery.data])

  const mutation = useMutation({
    mutationFn: createClass,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["classes"] })
      navigate(`/class-roster${yearId ? `?yearId=${yearId}` : ""}`)
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Unable to create class")
    },
  })

  return (
    <div>
      <PageHeader
        eyebrow="Academic year"
        title="Create new class"
        description="Add a grade and section to open a new class roster."
        actions={
          <Link to={`/classes${yearId ? `?yearId=${yearId}` : ""}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800">
            <ArrowLeft className="h-4 w-4" />
            Back to academic year
          </Link>
        }
      />

      <Card className="mx-auto max-w-2xl">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!yearId) {
              setFormError("Select an academic year")
              return
            }
            mutation.mutate({
              grade: grade.trim(),
              section: section.trim() || undefined,
              academicYearId: Number(yearId),
            })
          }}
        >
          <Field label="Grade">
            <Input value={grade} onChange={(event) => setGrade(event.target.value)} placeholder="Grade 5" required />
          </Field>

          <Field label="Section" hint="Optional">
            <Input value={section} onChange={(event) => setSection(event.target.value)} placeholder="A" />
          </Field>

          <Field label="Academic year" hint="The new class will belong to this academic year." htmlFor="new-class-year">
            <Select id="new-class-year" value={yearId} onChange={(event) => setYearId(event.target.value)} required disabled={yearsQuery.isLoading || !(yearsQuery.data?.length)}>
              <option value="">Select academic year</option>
              {(yearsQuery.data ?? []).map((year) => <option key={year.id} value={year.id}>{year.name}{asBool(year.isCurrent, year.current) ? " (Current)" : ""}</option>)}
            </Select>
          </Field>
          {yearsQuery.error instanceof Error ? <Alert tone="error">{yearsQuery.error.message}</Alert> : null}

          {formError ? <Alert tone="error">{formError}</Alert> : null}

          <div className="flex gap-2">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Creating..." : <><Plus className="h-4 w-4" /> Create class</>}
            </Button>
            <Link to={`/classes${yearId ? `?yearId=${yearId}` : ""}`} className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800">
                Cancel
            </Link>
          </div>
        </form>
      </Card>
    </div>
  )
}
