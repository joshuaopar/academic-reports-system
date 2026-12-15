import { useEffect, useState } from "react";
import { api } from "../../api/client";
import ClassLinks from "./ClassLinks";
import StreamReview from "./StreamReview";
import MarksPanel from "./MarksPanel";

const box = "rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-white text-ink";
const btn = "bg-school hover:bg-school-dark text-white rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-50";
const gradeFor = (v) => {
  if (v === undefined || v === "") return "";
  const g = [[90, "D1"], [80, "D2"], [75, "C3"], [65, "C4"], [60, "C5"], [55, "C6"], [50, "P7"], [40, "P8"]]
    .find(([floor]) => Number(v) >= floor);
  return g ? g[1] : "F9";
};

export default function ExamsPage() {
  const linkClass = window.location.pathname.match(/^\/enter\/(\d+)/)?.[1] || "";
  const linked = new URLSearchParams(window.location.search);
  const [terms, setTerms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [roster, setRoster] = useState([]);
  const [termId, setTermId] = useState("");
  const [classId, setClassId] = useState(linkClass);
  const [subjectId, setSubjectId] = useState("");
  const [exam, setExam] = useState(linked.get("exam") || "end");
  const [marks, setMarks] = useState({});
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(true);
  const fail = (e) => setError(e.message);

  useEffect(() => {
    Promise.all([api.get("/academics/term-years"), api.get("/academic/classes")]).then(([t, c]) => {
      setTerms(t);
      setClasses([...c].sort((a, b) => a.level_order - b.level_order));
      const cur = t.find((x) => x.is_current) || t[0];
      if (cur) setTermId(linked.get("term") || String(cur.id));
    }).catch(fail);
  }, []);

  useEffect(() => {
    setSubjectId(""); setSubjects([]); setRoster([]);
    if (!classId) return;
    api.get(`/marks/subjects?class_id=${classId}`).then(setSubjects).catch(fail);
    api.get(`/academics/class-roster/${classId}`).then(setRoster).catch(fail);
  }, [classId]);

  useEffect(() => {
    setMarks({}); setMsg(""); setError("");
    if (!termId || !subjectId) return;
    let stale = false;
    setBusy(true);
    const path = exam === "end"
      ? `/academics/exam-results/${termId}/${subjectId}`
      : `/academics/midterm-results/${termId}/${exam}/${subjectId}`;
    api.get(path).then((rows) => {
      if (stale) return;
      setMarks(Object.fromEntries(rows.map((r) => [r.student_id, String(Number(r.marks))])));
      setBusy(false);
    }).catch((e) => { if (!stale) fail(e); });
    return () => { stale = true; };
  }, [termId, subjectId, exam]);

  async function save() {
    setMsg(""); setError("");
    const entries = roster
      .filter((s) => marks[s.id] !== undefined && marks[s.id] !== "")
      .map((s) => ({ student_id: s.id, subject_id: Number(subjectId), marks: Number(marks[s.id]) }));
    if (!entries.length) return setError("Enter at least one mark.");
    if (entries.some((e) => !(e.marks >= 0 && e.marks <= 100))) return setError("Marks must be from 0 to 100.");
    setBusy(true);
    try {
      if (exam === "end") await api.post("/academics/exam-results", { term_id: Number(termId), entries });
      else await api.post("/academics/midterm-results", { term_id: Number(termId), set_number: Number(exam), entries });
      setMsg(`Saved ${entries.length} of ${roster.length} marks.`);
    } catch (e) { fail(e); }
    setBusy(false);
  }

  const year = terms.find((t) => String(t.id) === String(termId))?.year ?? "";
  const years = [...new Set(terms.map((t) => t.year))];
  const changeYear = (value) => {
    const list = terms.filter((t) => String(t.year) === value);
    setTermId(String((list.find((t) => t.is_current) || list[0])?.id || ""));
  };

  const [typed, setTyped] = useState(null);
  const [latest] = useState({ value: "" });
  const openYear = async (value) => {
    setTyped(value);
    latest.value = value;
    if (value.length !== 4 || Number(value) < 2026) return;
    try {
      const list = await api.post(`/academics/years/${value}`, {});
      if (latest.value !== value) return;
      const name = terms.find((t) => String(t.id) === String(termId))?.name;
      const inYear = list.filter((t) => String(t.year) === value);
      setTerms(list);
      setTermId(String((inYear.find((t) => t.name === name) || inYear[0])?.id || ""));
      setTyped(null);
    } catch (e) { fail(e); }
  };

  const picker = (value, set, label, items, key = "name") => (
    <select className={box} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}</option>
      {items.map((i) => <option key={i.id} value={i.id}>{i[key]}</option>)}
    </select>
  );

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Exams & Results</h1>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4">
        <input type="number" min="2026" step="1" className={box} aria-label="Year" value={typed ?? year}
          onChange={(e) => openYear(e.target.value)} onBlur={() => setTyped(null)} />
        {picker(termId, setTermId, "Term", terms.filter((t) => t.year === year))}
        {picker(classId, setClassId, "Class", classes)}
        <select className={box} value={exam} onChange={(e) => setExam(e.target.value)}>
          <option value="1">Month 1</option>
          <option value="2">Month 2</option>
          <option value="end">End of term</option>
        </select>
        {picker(subjectId, setSubjectId, "Subject", subjects)}
      </div>

      <ClassLinks classes={classes} termId={termId} exam={exam} />
      <StreamReview termId={termId} exam={exam} />
      <MarksPanel termId={termId} exam={exam} subjectId={subjectId} onLock={setLocked} />
      {classId && termId && (
        <a className="inline-block mb-4 text-sm font-medium text-school" target="_blank" rel="noreferrer"
          href={`/print/report/c${classId}?term=${termId}`}>Print reports for the whole class</a>
      )}
      {error && <div className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2 mb-3">{error}</div>}
      {msg && <div className="rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2 mb-3">{msg}</div>}

      {classId && (
        <div className="bg-surface rounded-2xl shadow-card overflow-hidden">
          {!roster.length && <p className="p-4 text-sm text-muted">No active learners in this class.</p>}
          {roster.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 text-sm">
              <div className="flex-1 min-w-0">
                <div className="text-ink font-medium">{s.full_name}</div>
                <div className="text-muted text-xs">{s.admission_number}, {s.stream}</div>
              </div>
              <a className="text-xs font-medium text-ink" target="_blank" rel="noreferrer" href={`/print/report/${s.id}?term=${termId}`}>Report</a>
              {subjectId && (
                <>
                  <input type="number" min="0" max="100" aria-label={`Marks for ${s.full_name}`} disabled={busy || locked}
                    value={marks[s.id] ?? ""} onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })}
                    className="w-20 rounded-lg border border-gray-200 px-2 py-1.5 text-center" />
                  <span className="w-7 text-xs font-semibold text-muted">{gradeFor(marks[s.id])}</span>
                </>
              )}
            </div>
          ))}
          {subjectId && roster.length > 0 && (
            <div className="p-4"><button className={btn} disabled={busy || locked} onClick={save}>Save marks</button></div>
          )}
        </div>
      )}
    </div>
  );
}
