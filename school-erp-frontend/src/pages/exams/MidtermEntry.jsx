import { useEffect, useState } from "react";
import { api } from "../../api/client";

const SCALE = [[90, "D1"], [80, "D2"], [75, "C3"], [65, "C4"], [60, "C5"], [55, "C6"], [50, "P7"], [40, "P8"]];
function gradeFor(v) {
  if (v === "" || v === null || isNaN(Number(v))) return "";
  const m = Number(v);
  for (const [floor, g] of SCALE) if (m >= floor) return g;
  return "F9";
}
const box = "rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-white text-ink";

export default function MidtermEntry() {
  const [terms, setTerms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [roster, setRoster] = useState([]);
  const [termId, setTermId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [setNo, setSetNo] = useState("1");
  const [marks, setMarks] = useState({});
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/academic/terms"), api.get("/academic/classes")])
      .then(([t, c]) => {
        setTerms(t);
        setClasses([...c].sort((a, b) => a.level_order - b.level_order));
        const cur = t.find((x) => x.is_current) || t[0];
        if (cur) setTermId(String(cur.id));
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    setSubjectId("");
    setSubjects([]);
    setRoster([]);
    if (!classId) return;
    api.get(`/academics/subjects?school_class_id=${classId}`).then(setSubjects).catch((e) => setError(e.message));
    api.get(`/academics/class-roster/${classId}`).then(setRoster).catch((e) => setError(e.message));
  }, [classId]);

  useEffect(() => {
    setMarks({});
    setMsg("");
    if (!termId || !subjectId) return;
    api.get(`/academics/midterm-results/${termId}/${setNo}/${subjectId}`)
      .then((rows) => {
        const m = {};
        rows.forEach((r) => { m[r.student_id] = String(r.marks); });
        setMarks(m);
      })
      .catch((e) => setError(e.message));
  }, [termId, subjectId, setNo]);

  async function save() {
    setError("");
    setMsg("");
    const entries = Object.entries(marks)
      .filter(([, v]) => v !== "" && !isNaN(Number(v)))
      .map(([id, v]) => ({ student_id: Number(id), subject_id: Number(subjectId), marks: Number(v) }));
    if (entries.some((e) => e.marks < 0 || e.marks > 100)) {
      setError("Marks must be between 0 and 100");
      return;
    }
    if (entries.length === 0) {
      setError("Enter at least one mark");
      return;
    }
    setSaving(true);
    try {
      await api.post("/academics/midterm-results", {
        term_id: Number(termId),
        set_number: Number(setNo),
        entries,
      });
      setMsg(`Saved ${entries.length} mark(s)`);
    } catch (e) {
      setError(e.message);
    }
    setSaving(false);
  }

  const ready = termId && classId && subjectId;

  return (
    <div className="max-w-3xl mx-auto p-4">
      <h1 className="text-lg font-semibold text-ink mb-4">Mid-term marks entry</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <select className={box} value={termId} onChange={(e) => setTermId(e.target.value)}>
          <option value="">Term</option>
          {terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select className={box} value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">Class</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className={box} value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!classId}>
          <option value="">Subject</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className={box} value={setNo} onChange={(e) => setSetNo(e.target.value)}>
          <option value="1">Set One</option>
          <option value="2">Set Two</option>
        </select>
      </div>

      {error && <div className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2 mb-3">{error}</div>}
      {msg && <div className="rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2 mb-3">{msg}</div>}

      {ready && (
        <div className="bg-surface rounded-2xl shadow-card overflow-hidden">
          {roster.length === 0 && <p className="p-4 text-sm text-muted">No active pupils in this class.</p>}
          {roster.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-gray-100 text-sm">
              <div className="min-w-0">
                <span className="text-ink font-medium">{s.full_name}</span>
                <span className="text-muted ml-2 text-xs">{s.admission_number} · {s.stream}</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number" min="0" max="100" inputMode="decimal"
                  value={marks[s.id] ?? ""}
                  onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })}
                  className="w-20 rounded-lg border border-gray-200 px-2 py-1.5 text-sm text-center"
                />
                <span className="w-8 text-xs font-semibold text-muted">{gradeFor(marks[s.id] ?? "")}</span>
              </div>
            </div>
          ))}
          {roster.length > 0 && (
            <div className="p-4">
              <button onClick={save} disabled={saving}
                className="bg-school hover:bg-school-dark text-white rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-50">
                {saving ? "Saving..." : "Save marks"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
