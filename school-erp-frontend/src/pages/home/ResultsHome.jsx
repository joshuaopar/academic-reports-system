import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import TermPicker from "../exams/TermPicker";
import PerformancePrint from "./PerformancePrint";

const panel = "bg-surface border border-gray-200 rounded-xl p-4";
const tone = (v) => (v >= 60 ? "#34a853" : v >= 40 ? "#f0a020" : "#d93025");

function Row({ label, x, onClick, active }) {
  return (
    <button type="button" onClick={onClick} title={`${x.pass}% passed, from ${x.count} marks`}
      className={`w-full flex items-center gap-3 px-2 py-2 rounded-lg text-sm text-left hover:bg-gray-100 ${active ? "bg-gray-100" : ""}`}>
      <span className="w-36 truncate text-ink">{label}</span>
      <span className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
        <span className="block h-full transition-all duration-500" style={{ width: `${x.average}%`, background: tone(x.average) }} />
      </span>
      <b className="w-10 text-right">{x.average}%</b>
    </button>
  );
}

export default function ResultsHome() {
  const { user } = useAuth();
  const boss = ["admin", "head_teacher"].includes(user.role);
  const [termId, setTermId] = useState("");
  const [exam, setExam] = useState("end");
  const [data, setData] = useState(null);
  const [entry, setEntry] = useState([]);
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!boss || !termId) return;
    let stale = false;
    setData(null); setOpen(null); setNote("");
    Promise.all([api.get(`/marks/performance/${termId}/${exam}`), api.get(`/marks/admin/${termId}/${exam}`)])
      .then(([p, a]) => { if (!stale) { setData(p); setEntry(a.subjects); } })
      .catch((e) => { if (!stale) setNote(e.message); });
    return () => { stale = true; };
  }, [termId, exam]);

  const ranked = [...(data?.classes || [])].sort((a, b) => b.average - a.average);
  const chosen = ranked.find((c) => c.id === open);
  const toggle = (key) => setOpen(open === key ? null : key);
  const cards = data && data.average !== null ? [
    ["School average", `${data.average}%`, `${data.pass}% of marks are passes`],
    ["Best class", ranked[0].name, `${ranked[0].average}% average. Click for subjects`, ranked[0].id],
    ["Class needing help", ranked.length > 1 ? ranked[ranked.length - 1].name : "-", ranked.length > 1 ? `${ranked[ranked.length - 1].average}% average` : "Only one class has marks", ranked[ranked.length - 1].id],
    ["Learners to support", data.learners.length, "Below 40%. Click to see names", "learners"],
  ] : [];

  return (
    <div className="p-4 sm:p-8 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Academic Performance</h1>
          <p className="text-muted text-sm">Novic Day and Boarding Primary School</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {boss && (
            <>
              <TermPicker value={termId} onChange={setTermId} />
              <select className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" value={exam} onChange={(e) => setExam(e.target.value)}>
                <option value="1">Month 1</option>
                <option value="2">Month 2</option>
                <option value="end">End of term</option>
              </select>
            </>
          )}
          <Link to="/academic?tab=exams" className="rounded-lg bg-school text-white px-4 py-2 text-sm font-medium">{boss ? "Marks and reports" : "Enter marks"}</Link>
        </div>
      </div>
      {note && <p className="text-red-700 text-sm mb-3">{note}</p>}
      {boss && data && data.average !== null && <PerformancePrint data={data} ranked={ranked} exam={exam} termId={termId} />}
      {!boss && <div className={`${panel} text-sm`}>Choose your class and subject, save the marks, then press Submit.</div>}
      {boss && data && data.average === null && <div className={`${panel} text-sm`}>No marks have been saved for this exam yet.</div>}

      {cards.length > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {cards.map(([label, value, sub, key]) => (
              <button type="button" key={label} disabled={!key} onClick={() => toggle(key)}
                className={`${panel} text-left ${key ? "hover:border-school" : ""} ${key && open === key ? "border-school ring-2 ring-school/20" : ""}`}>
                <span className="block text-xs uppercase tracking-wide text-muted">{label}</span>
                <span className="block text-2xl font-semibold text-ink mt-1">{value}</span>
                <span className="block text-xs text-muted">{sub}</span>
              </button>
            ))}
          </div>

          {open === "learners" && (
            <div className={`${panel} mb-4 text-sm`}>
              <h2 className="font-semibold text-ink mb-2">Learners to support</h2>
              {!data.learners.length && <p className="text-muted">No learner is averaging below 40%.</p>}
              {data.learners.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center gap-3 py-2 border-t border-gray-100">
                  <span className="flex-1 min-w-[10rem]"><b>{l.name}</b><span className="block text-xs text-muted">{l.adm}, {l.class}</span></span>
                  <span className="text-muted">Weakest: {l.weakest}</span>
                  <b style={{ color: tone(l.average) }}>{l.average}%</b>
                  <a className="text-school font-medium" target="_blank" rel="noreferrer" href={`/print/report/${l.id}?term=${termId}`}>Report</a>
                </div>
              ))}
            </div>
          )}
          {chosen && (
            <div className={`${panel} mb-4`}>
              <div className="flex justify-between gap-3 mb-2">
                <h2 className="font-semibold text-ink">{chosen.name}: all subjects, weakest first</h2>
                <Link className="text-sm text-school font-medium" to={`/enter/${chosen.id}?term=${termId}&exam=${exam}`}>Open marks</Link>
              </div>
              {chosen.subjects.map((s) => <Row key={s.name} label={s.name} x={s} />)}
            </div>
          )}

          <div className={`${panel} mb-4`}>
            <h2 className="font-semibold text-ink">Where to improve</h2>
            <p className="text-xs text-muted mb-2">The weakest subject in each class. Click a class to see all its subjects.</p>
            {data.classes.map((c) => <Row key={c.id} label={`${c.name} ${c.subjects[0].name}`} x={c.subjects[0]} active={open === c.id} onClick={() => toggle(c.id)} />)}
          </div>
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div className={panel}>
              <h2 className="font-semibold text-ink mb-2">Class ranking</h2>
              {ranked.map((c) => <Row key={c.id} label={c.name} x={c} active={open === c.id} onClick={() => toggle(c.id)} />)}
            </div>
            <div className={panel}>
              <h2 className="font-semibold text-ink mb-2">Subjects across the school</h2>
              {data.subjects.map((s) => <Row key={s.name} label={s.name} x={s} />)}
            </div>
          </div>
        </>
      )}
      {boss && data && (
        <div className={`${panel} text-sm`}>
          <b>Marks entry:</b> {entry.filter((s) => s.status === "not submitted").length} of {entry.length} subjects still awaiting marks, {entry.filter((s) => s.status === "submitted").length} awaiting approval.
        </div>
      )}
    </div>
  );
}
