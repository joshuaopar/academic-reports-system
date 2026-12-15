// "Reports" tab: pick a term and a class, then print one learner, one stream or the whole class.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { isLowerPrimary } from "./reportParts";

const box = "rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-white text-ink";
const primary = "inline-flex items-center rounded-xl bg-school hover:bg-school-dark text-white px-4 py-2.5 text-sm font-medium";
const ghost = "inline-flex items-center rounded-xl border border-gray-200 bg-white hover:bg-black/5 text-ink px-4 py-2.5 text-sm font-medium";

export default function ReportsTab() {
  const [terms, setTerms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [streams, setStreams] = useState([]);
  const [termId, setTermId] = useState("");
  const [classId, setClassId] = useState("");
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/academic/terms"), api.get("/academic/classes"), api.get("/academic/streams")])
      .then(([t, c, s]) => {
        setTerms(t);
        setClasses([...c].sort((a, b) => a.level_order - b.level_order));
        setStreams(s);
        const cur = t.find((x) => x.is_current) || t[0];
        if (cur) setTermId(String(cur.id));
      }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    setRoster([]); setSearch("");
    if (!classId) return;
    let stale = false;
    setLoading(true);
    api.get(`/academics/class-roster/${classId}`)
      .then((r) => { if (!stale) { setRoster(r); setLoading(false); } })
      .catch((e) => { if (!stale) { setError(e.message); setLoading(false); } });
    return () => { stale = true; };
  }, [classId]);

  const cls = classes.find((c) => String(c.id) === String(classId));
  const classStreams = streams.filter((s) => String(s.school_class_id) === String(classId));
  const countIn = (name) => roster.filter((r) => r.stream === name).length;
  const q = search.trim().toLowerCase();
  const shown = roster.filter((r) => !q || r.full_name.toLowerCase().includes(q) || String(r.admission_number || "").toLowerCase().includes(q));
  const layout = cls ? (isLowerPrimary(cls.name) ? "Termly Assessment Report (Set One, Two, Three)" : "Report Form (with grading scale)") : "";
  const link = (who) => `/print/report/${who}?term=${termId}`;

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink">Print report cards</h1>
      <p className="text-sm text-muted mt-1 mb-5">Choose the term and the class. P1 to P3 print the Termly Assessment Report, P4 to P7 print the Report Form.</p>

      {error && <div className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2 mb-3">{error}</div>}

      <label className="block text-xs font-medium text-muted mb-1">Term</label>
      <select className={`${box} mb-5 w-full sm:w-64`} value={termId} onChange={(e) => setTermId(e.target.value)}>
        {terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>

      <label className="block text-xs font-medium text-muted mb-2">Class</label>
      <div className="flex flex-wrap gap-2 mb-6">
        {classes.map((c) => (
          <button key={c.id} onClick={() => setClassId(String(c.id))}
            className={`rounded-xl px-4 py-2.5 text-sm font-medium border transition ${
              String(c.id) === String(classId) ? "bg-school text-white border-school" : "bg-white text-ink border-gray-200 hover:bg-black/5"}`}>
            {c.name}
          </button>
        ))}
        {!classes.length && !error && <span className="text-sm text-muted">Loading classes...</span>}
      </div>

      {cls && (
        <div className="bg-surface rounded-2xl shadow-card p-4 sm:p-5 mb-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">{cls.name}</h2>
            <span className="text-xs text-muted">{loading ? "Loading..." : `${roster.length} learner${roster.length === 1 ? "" : "s"}`}</span>
          </div>
          <p className="text-xs text-muted mt-0.5 mb-4">{layout}</p>
          <div className="flex flex-wrap gap-2">
            <a className={`${primary} ${!termId || !roster.length ? "pointer-events-none opacity-50" : ""}`} target="_blank" rel="noreferrer" href={link(`c${cls.id}`)}>
              Print whole class
            </a>
            {classStreams.map((s) => (
              <a key={s.id} className={`${ghost} ${!termId || !countIn(s.name) ? "pointer-events-none opacity-50" : ""}`} target="_blank" rel="noreferrer" href={link(`s${s.id}`)}>
                Print stream {s.name} ({countIn(s.name)})
              </a>
            ))}
          </div>
          <p className="text-xs text-muted mt-3">Each report opens in a new tab. Set the fees, dates and next term there, then press Print.</p>
        </div>
      )}

      {cls && roster.length > 0 && (
        <div className="bg-surface rounded-2xl shadow-card overflow-hidden">
          <div className="p-3 border-b border-gray-100">
            <input className={`${box} w-full`} placeholder="Search by name or admission number" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {shown.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 text-sm">
              <div className="flex-1 min-w-0">
                <div className="text-ink font-medium">{s.full_name}</div>
                <div className="text-muted text-xs">{s.admission_number}, stream {s.stream}</div>
              </div>
              <a className="text-sm font-medium text-school" target="_blank" rel="noreferrer" href={link(s.id)}>Report</a>
            </div>
          ))}
          {!shown.length && <p className="p-4 text-sm text-muted">No learner matches "{search}".</p>}
        </div>
      )}
      {cls && !loading && !roster.length && <p className="text-sm text-muted">No active learners in {cls.name}.</p>}
    </div>
  );
}
