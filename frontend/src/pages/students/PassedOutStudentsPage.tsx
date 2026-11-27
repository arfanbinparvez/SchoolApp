import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field, Select } from "@/components/ui/input"
import { Table, TBody, Td, Th, THead } from "@/components/ui/table"
import { listAllDiscontinued } from "@/lib/api"
import { formatDate } from "@/lib/format"

const PASS_OUT_REASON = "Passed out student in academic "

export function PassedOutStudentsPage() {
  const [academicYear, setAcademicYear] = useState("")
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null)
  const query = useQuery({ queryKey: ["discontinued", "pass-out"], queryFn: () => listAllDiscontinued({}) })
  const passedOut = useMemo(() => (query.data ?? []).filter((item) => item.reason.startsWith(PASS_OUT_REASON)), [query.data])
  const years = Array.from(new Set(passedOut.map((item) => item.academicYear))).sort((a, b) => b.localeCompare(a))
  const yearRows = academicYear ? passedOut.filter((item) => item.academicYear === academicYear) : passedOut
  const classes = Array.from(new Map(yearRows.map((item) => [item.classId, item])).values())
  const selectedClass = classes.find((item) => item.classId === selectedClassId)
  const students = selectedClass ? yearRows.filter((item) => item.classId === selectedClass.classId) : []

  return <div>
    <PageHeader title="Pass out" description="Browse students who passed out, grouped by their final class and academic year." />
    {query.isLoading ? <LoadingState label="Loading pass-out records..." /> : query.error instanceof Error ? <Alert tone="error">{query.error.message}</Alert> : passedOut.length === 0 ? <EmptyState title="No pass-out records">Students passed out during promotion will appear here.</EmptyState> : <>
      <Card className="mb-4 p-4"><Field label="Academic year"><Select value={academicYear} onChange={(event) => { setAcademicYear(event.target.value); setSelectedClassId(null) }}><option value="">All academic years</option>{years.map((year) => <option key={year} value={year}>{year}</option>)}</Select></Field></Card>
      {selectedClass ? <>
        <div className="mb-3 flex items-center justify-between"><div><h2 className="text-lg font-semibold">Class {selectedClass.grade}{selectedClass.section ? ` - ${selectedClass.section}` : ""}</h2><p className="text-sm text-slate-500">Academic year {selectedClass.academicYear} · {students.length} students</p></div><Button variant="outline" size="sm" onClick={() => setSelectedClassId(null)}>All classes</Button></div>
        <Card><Table><THead><Th>Student</Th><Th>Admission number</Th><Th>Passed out on</Th><Th><span className="sr-only">Open record</span></Th></THead><TBody>{students.map((student) => <tr key={student.enrollmentId} className="group"><Td><Link className="font-medium text-slate-900 group-hover:text-teal-800 group-hover:underline" to={`/students/discontinued/${student.studentId}?enrollmentId=${student.enrollmentId}`}>{student.studentName}</Link></Td><Td className="tnum">{student.admissionNumber}</Td><Td>{formatDate(student.discontinuationDate)}</Td><Td><Link to={`/students/discontinued/${student.studentId}?enrollmentId=${student.enrollmentId}`} aria-label={`Open ${student.studentName}`}><ChevronRight className="h-4 w-4 text-slate-400" /></Link></Td></tr>)}</TBody></Table></Card>
      </> : classes.length === 0 ? <EmptyState title="No pass-out classes for this year">Choose another academic year.</EmptyState> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{classes.map((item) => {
        const count = yearRows.filter((student) => student.classId === item.classId).length
        return <button type="button" key={`${item.academicYear}-${item.classId}`} onClick={() => setSelectedClassId(item.classId)} className="text-left"><Card className="h-full p-4 transition hover:border-teal-300 hover:shadow-sm"><p className="font-semibold text-slate-900">{item.grade}{item.section ? ` - ${item.section}` : ""}</p><p className="mt-1 text-sm text-slate-500">{item.academicYear} · {count} students</p><p className="mt-3 text-sm font-medium text-teal-800">View roster →</p></Card></button>
      })}</div>}
    </>}
  </div>
}
