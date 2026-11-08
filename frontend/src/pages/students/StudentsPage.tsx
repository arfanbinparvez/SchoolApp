import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import { ChevronRight, Search, UserPlus, X } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { getActiveStudentCount, searchStudents } from "@/lib/api"
import { formatPhone } from "@/lib/format"

const RESULT_LIMIT = 100

/** The API sends "6 - B"; the grid shows "6B". */
function shortClass(value?: string | null) {
  if (!value) return "—"
  return value.replace(/\s*-\s*/g, "")
}

export function StudentsPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const [submitted, setSubmitted] = useState("")

  const studentsQuery = useQuery({
    queryKey: ["students", submitted],
    queryFn: () => searchStudents({ q: submitted || undefined, limit: RESULT_LIMIT }),
  })
  const activeCountQuery = useQuery({ queryKey: ["active-student-count"], queryFn: getActiveStudentCount })

  const students = studentsQuery.data ?? []
  const atLimit = students.length >= RESULT_LIMIT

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
          <div className="flex gap-2">
            <Button type="submit">Search</Button>
            {submitted ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setQuery("")
                  setSubmitted("")
                }}
              >
                <X aria-hidden className="h-4 w-4" />
                Clear
              </Button>
            ) : null}
          </div>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13px] text-slate-600">
          <span className="tnum font-semibold text-slate-900">{activeCountQuery.data ?? "—"}</span> active students
          {submitted ? <span className="text-slate-500"> · {students.length} matching records for “{submitted}”</span> : null}
        </p>
        {atLimit ? (
          <p className="text-[12px] text-slate-500">Result limit reached. Narrow the search to see more.</p>
        ) : null}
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
                Rows 1–{students.length} of {students.length}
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
    </div>
  )
}
