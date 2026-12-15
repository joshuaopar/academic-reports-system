import { useEffect, useState } from "react";
import { api } from "../../api/client";

function Card({ title, children }) {
  return (
    <div className="bg-surface rounded-2xl shadow-card p-5 mb-6">
      <h2 className="text-sm font-semibold text-ink mb-3">{title}</h2>
      {children}
    </div>
  );
}

export default function ExamsPage() {
  const [classes, setClasses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [subjectForm, setSubjectForm] = useState({ name: "", school_class_id: "" });
  const [resultForm, setResultForm] = useState({
    term_id: "",
    student_id: "",
    subject_id: "",
    marks: "",
  });
  const [reportForm, setReportForm] = useState({ student_id: "", term_id: "" });
  const [reportCard, setReportCard] = useState(null);

  async function loadAll() {
    setError("");
    try {
      const [c, t, s, subj] = await Promise.all([
        api.get("/academic/classes"),
        api.get("/academic/terms"),
        api.get("/students"),
        api.get("/academics/subjects"),
      ]);
      setClasses(c);
      setTerms(t);
      setStudents(s);
      setSubjects(subj);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function studentNameFor(id) {
    return students.find((s) => s.id === id)?.full_name || `Student #${id}`;
  }
  function classNameFor(id) {
    return classes.find((c) => c.id === id)?.name || id;
  }

  async function submitSubject(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/academics/subjects", {
        name: subjectForm.name,
        school_class_id: Number(subjectForm.school_class_id),
      });
      setSubjectForm({ name: "", school_class_id: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitResult(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/academics/exam-results", {
        term_id: Number(resultForm.term_id),
        entries: [
          {
            student_id: Number(resultForm.student_id),
            subject_id: Number(resultForm.subject_id),
            marks: Number(resultForm.marks),
          },
        ],
      });
      setMessage("Result recorded.");
      setResultForm({ ...resultForm, marks: "" });
    } catch (err) {
      setError(err.message);
    }
  }

  async function fetchReportCard(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setReportCard(null);
    try {
      const data = await api.get(
        `/academics/report-card/${reportForm.student_id}/${reportForm.term_id}`
      );
      setReportCard(data);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Exams & Results</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      <Card title="Subjects">
        <form onSubmit={submitSubject} className="flex flex-wrap gap-2 mb-4">
          <input
            placeholder="Subject name"
            value={subjectForm.name}
            onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm flex-1"
            required
          />
          <select
            value={subjectForm.school_class_id}
            onChange={(e) => setSubjectForm({ ...subjectForm, school_class_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {subjects.map((s) => (
            <div key={s.id} className="flex justify-between px-2 py-1">
              <span>{s.name}</span>
              <span className="text-muted">{classNameFor(s.school_class_id)}</span>
            </div>
          ))}
          {subjects.length === 0 && <p className="text-muted text-sm">No subjects yet.</p>}
        </div>
      </Card>

      <Card title="Record Exam Result">
        <form onSubmit={submitResult} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={resultForm.term_id}
            onChange={(e) => setResultForm({ ...resultForm, term_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <select
            value={resultForm.student_id}
            onChange={(e) => setResultForm({ ...resultForm, student_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
          <select
            value={resultForm.subject_id}
            onChange={(e) => setResultForm({ ...resultForm, subject_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Subject</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Marks (out of 100)"
            value={resultForm.marks}
            onChange={(e) => setResultForm({ ...resultForm, marks: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <button className="col-span-2 bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Save Result
          </button>
        </form>
      </Card>

      <Card title="Report Card">
        <form onSubmit={fetchReportCard} className="flex flex-wrap gap-2 mb-4">
          <select
            value={reportForm.student_id}
            onChange={(e) => setReportForm({ ...reportForm, student_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm flex-1"
            required
          >
            <option value="">Student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
          <select
            value={reportForm.term_id}
            onChange={(e) => setReportForm({ ...reportForm, term_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            View
          </button>
        </form>

        {reportCard && (
          <div className="border border-gray-100 rounded-xl p-4">
            <p className="font-medium text-ink mb-2">{reportCard.student_name}</p>
            <div className="space-y-1 text-sm mb-2">
              {reportCard.subjects.map((sub, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{sub.subject_name}</span>
                  <span>{sub.marks} ({sub.grade})</span>
                </div>
              ))}
            </div>
            <div className="border-t border-gray-100 pt-2 text-sm flex justify-between font-medium">
              <span>Total / Average</span>
              <span>{reportCard.total_marks} / {reportCard.average_marks}</span>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
