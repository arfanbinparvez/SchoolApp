import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import { ChevronRight, Search, UserPlus } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, Input, Select } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { Toggle } from "@/components/ui/toggle"
import { Pagination } from "@/components/ui/pagination"
import { getActiveStudentCount, listClasses, listYears, searchStudents, type SchoolClass } from "@/lib/api"
import { formatPhone } from "@/lib/format"

const PAGE_SIZE = 25

/** The API sends "6 - B"; the grid shows "6B". */
function shortClass(value?: string | null) {
  if (!value) return "—"
  return value.replace(/\s*-\s*/g, "")
}

export function StudentsPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const [submitted, setSubmitted] = useState("")
  const [includeDiscontinued, setIncludeDiscontinued] = useState(false)
  const [grade, setGrade] = useState<string | null>(null)
  const [section, setSection] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  const yearsQuery = useQuery({ queryKey: ["years"], queryFn: listYears })
  const currentYear = yearsQuery.data?.find((y) => y.isCurrent ?? y.current) ?? null

  const classesQuery = useQuery({
    queryKey: ["classes", currentYear?.id],
    queryFn: () => listClasses(Number(currentYear!.id)),
    enabled: Boolean(currentYear?.id),
  })
  const classes: SchoolClass[] = classesQuery.data ?? []

  const grades = Array.from(new Set(classes.map((c) => c.grade))).sort()
  const sections = Array.from(
    new Set(classes.filter((c) => c.grade === grade).map((c) => c.section).filter(Boolean)),
  ).sort()

  // Keep the chosen section valid for the selected grade.
  useEffect(() => {
    if (section && !sections.includes(section)) {
      setSection(null)
    }
  }, [grade, section, sections])

  // Reset page whenever the search scope changes.
  useEffect(() => {
    setPage(1)
  }, [submitted, includeDiscontinued, grade, section])

  const studentsQuery = useQuery({
    queryKey: ["students", submitted, includeDiscontinued, grade, section, page],
    queryFn: () =>
      searchStudents({
        q: submitted || undefined,
        grade: grade ?? undefined,
        section: section ?? undefined,
        limit: PAGE_SIZE + 1,
        offset: (page - 1) * PAGE_SIZE,
        includeDiscontinued,
      }),
  })
  const activeCountQuery = useQuery({ queryKey: ["active-student-count"], queryFn: getActiveStudentCount })

  const allStudents = studentsQuery.data ?? []
  const students = allStudents.slice(0, PAGE_SIZE)
  const hasNext = allStudents.length > PAGE_SIZE
  const startRow = (page - 1) * PAGE_SIZE + 1
  const endRow = startRow + students.length - 1

  return (
    <div>
      <PageHeader
        title="Students"
        actions={
          <>
            <Button onClick={() => navigate("/admissions")}>
              <UserPlus aria-hidden className="h-4 w-4" />
              New admission
            </Button>
          </>
        }
      />

      <form
        className="rounded-xl border border-slate-200 bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitted(query.trim())
          setPage(1)
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Field label="Search" htmlFor="student-search">
              <span className="relative block">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="student-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Name, admission number, parent contact, Aadhaar, PEN, parent name or address"
                  className="pl-8"
                />
              </span>
            </Field>
          </div>
          <div className="min-w-0 flex-1">
            <Field label="Class" htmlFor="student-class">
              <Select id="student-class" value={grade ?? ""} onChange={(event) => setGrade(event.target.value || null)} className="w-full">
                <option value="">All classes</option>
                {grades.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="min-w-0 flex-1">
            <Field label="Section" htmlFor="student-section">
              <Select id="student-section" value={section ?? ""} onChange={(event) => setSection(event.target.value || null)} disabled={!grade} className="w-full">
                <option value="">All sections</option>
                {sections.map((s) => (
                  <option key={s} value={s!}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit">Search</Button>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <Toggle
            checked={includeDiscontinued}
            onCheckedChange={setIncludeDiscontinued}
            label="Include discontinued"
          />
        </div>
        {includeDiscontinued ? (
          <div className="mt-1 ml-9 text-[12px] text-slate-500">
            Searches students across all academic years
          </div>
        ) : null}
      </form>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13px] text-slate-600">
          <span className="tnum font-semibold text-slate-900">{activeCountQuery.data ?? "—"}</span> active students
          {submitted ? <span className="text-slate-500"> · {students.length} matching records for “{submitted}”</span> : null}
        </p>
      </div>

      {studentsQuery.isLoading ? (
        <div className="mt-3">
          <LoadingState label="Loading students..." />
        </div>
      ) : null}

      {studentsQuery.error instanceof Error ? (
        <div className="mt-3">
          <Alert tone="error">{studentsQuery.error.message}</Alert>
        </div>
      ) : null}

      {!studentsQuery.isLoading && !studentsQuery.error && students.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title={submitted ? `No students match “${submitted}”` : "No students yet"}
            action={
              <Button variant="outline" size="sm" onClick={() => navigate("/admissions")}>
                Admit a student
              </Button>
            }
          >
            Search by name, admission number, parent contact, Aadhaar number, PEN, parent’s name or address.
          </EmptyState>
        </div>
      ) : null}

      {students.length > 0 ? (
        <div className="mt-3">
          <Table
            footer={
              <p className="tnum text-[12px] text-slate-500">
                Rows {startRow}–{endRow}{hasNext ? ", more available" : ""}
              </p>
            }
          >
            <THead>
              <Th>Student</Th>
              <Th className="w-40">Admission no.</Th>
              <Th className="w-24">Class</Th>
              <Th className="w-48">Father</Th>
              <Th className="w-36">Contact</Th>
              <Th className="w-10">
                <span className="sr-only">Open record</span>
              </Th>
            </THead>
            <TBody>
              {students.map((student) => (
                <tr key={student.id} className="group hover:bg-slate-50/80">
                  <Td>
                    <Link
                      to={`/students/${student.id}`}
                      className="font-medium text-slate-900 group-hover:text-teal-800 group-hover:underline"
                    >
                      {student.name}
                    </Link>
                  </Td>
                  <Td className="tnum whitespace-nowrap text-slate-600">{student.admissionNumber}</Td>
                  <Td className="whitespace-nowrap text-slate-600">{shortClass(student.className)}</Td>
                  <Td className="whitespace-nowrap text-slate-600">{student.fatherName ?? "—"}</Td>
                  <Td className="tnum whitespace-nowrap text-slate-600">
                    {student.contactNumber ? formatPhone(student.contactNumber) : "—"}
                  </Td>
                  <Td className="px-2">
                    <Link to={`/students/${student.id}`} aria-label={`Open ${student.name}`}>
                      <ChevronRight
                        aria-hidden
                        className="h-4 w-4 text-slate-300 group-hover:text-slate-500"
                      />
                    </Link>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        </div>
      ) : null}

      {!studentsQuery.isLoading && !studentsQuery.error && students.length > 0 ? (
        <div className="mt-3 flex items-center justify-between">
          <Pagination
            page={page}
            hasNext={hasNext}
            onNext={() => setPage((p) => p + 1)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
          />
        </div>
      ) : null}
    </div>
  )
}
