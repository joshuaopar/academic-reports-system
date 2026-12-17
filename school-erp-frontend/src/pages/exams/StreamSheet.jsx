import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import ClassList from "./ClassList";

const EXAMS = { 1: "Month 1", 2: "Month 2", end: "End of term" };
const STATUS_TEXT = {
  open: "Open for entry",
  submitted: "Submitted, waiting for the admin",
  verified: "Verified and locked",
};
const TONE = {
  open: "bg-gray-100 text-gray-700",
  submitted: "bg-amber-100 text-amber-800",
  verified: "bg-green-100 text-green-800",
};
const btn = "rounded-xl bg-school text-white px-4 py-2.5 text-sm font-medium disabled:opacity-50";
const ghost = "rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-ink disabled:opacity-50";

// The four subjects that decide a learner's division (same rule as the report card)
const CORE = [/eng/i, /math|mtc/i, /s\.?s\.?t|social/i, /^\s*sci/i];
const POINTS = { D1: 1, D2: 2, C3: 3, C4: 4, C5: 5, C6: 6, P7: 7, P8: 8, F9: 9 };
const divisionFor = (a) => (a <= 12 ? "1" : a <= 23 ? "2" : a <= 29 ? "3" : a <= 34 ? "4" : "U");
const DIV_TONE = {
  1: "bg-green-100 text-green-800",
  2: "bg-blue-100 text-blue-800",
  3: "bg-amber-100 text-amber-800",
  4: "bg-orange-100 text-orange-800",
  U: "bg-red-100 text-red-800",
};

const gradeFor = (v) => {
  if (v === undefined || v === "" || Number.isNaN(Number(v))) return "";
  const g = [[90, "D1"], [80, "D2"], [75, "C3"], [65, "C4"], [60, "C5"], [55, "C6"], [50, "P7"], [40, "P8"]]
    .find(([floor]) => Number(v) >= floor);
  return g ? g[1] : "F9";
};
const valid = (v) => v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100;
const read = (k, fallback) => {
  try { const x = JSON.parse(localStorage.getItem(k)); return x ?? fallback; } catch { return fallback; }
};
const save = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ }
};

export default function StreamSheet() {
  const { streamId } = useParams();
  const [query] = useSearchParams();
  const termId = query.get("term") || "";
  const exam = query.get("exam") || "end";
  const { user } = useAuth();
  const boss = ["admin", "head_teacher"].includes(user.role);
  const base = `sheet:${streamId}:${termId}:${exam}`;

  const [data, setData] = useState(() => read(`${base}:cache`, null));
  const [draft, setDraft] = useState(() => read(`${base}:draft`, {}));
  const [online, setOnline] = useState(navigator.onLine);
  const [fromCache, setFromCache] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const d = await api.get(`/marks/stream/${streamId}?term_id=${termId}&exam=${exam}`);
      setData(d);
      save(`${base}:cache`, d);
      setFromCache(false);
      return true;
    } catch (e) {
      if (e instanceof TypeError) setFromCache(true);
      else setError(e.message);
      return false;
    }
  };

  useEffect(() => { if (termId) load(); }, [streamId, termId, exam]);
  useEffect(() => { save(`${base}:draft`, draft); }, [draft]);
  useEffect(() => {
    const on = () => { setOnline(true); load(); };
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  if (!termId) return <p className="p-6 text-sm text-red-700">This link has no term. Ask the admin for a new link.</p>;
  if (!data) {
    return (
      <div className="p-6 text-sm">
        {error
          ? <p className="text-red-700">{error}</p>
          : fromCache
            ? <p className="text-red-700">No connection, and this sheet has never been opened on this phone. Connect to the school Wi-Fi and open the link again.</p>
            : <p className="text-muted">Loading...</p>}
      </div>
    );
  }

  const status = data.status || "open";
  const editable = status === "open" || (boss && status === "submitted");
  const serverVal = (sub, stu) => {
    const v = data.marks?.[sub]?.[stu];
    return v === undefined ? "" : String(v);
  };
  const cell = (sub, stu) => draft[sub]?.[stu] ?? serverVal(sub, stu);
  const setCell = (sub, stu, v) =>
    setDraft((d) => ({ ...d, [sub]: { ...(d[sub] || {}), [stu]: v } }));

  let bad = 0;
  const changes = [];
  for (const [sub, rows] of Object.entries(draft)) {
    for (const [stu, v] of Object.entries(rows)) {
      if (v === "") continue;
      if (!valid(v)) { bad++; continue; }
      const old = serverVal(sub, stu);
      if (old === "" || Number(v) !== Number(old)) changes.push({ sub, stu, marks: Number(v) });
    }
  }

  // ---- Totals, aggregates and divisions (live, include marks not yet sent) ----
  // P1 to P3: total out of 600 (same bands as the report). P4 to P7: aggregates from English, Maths, SST and Science.
  const lower = /^p\.?\s*[123]$/i.test(data.stream.class_name);
  const coreCols = CORE.map((re) => data.subjects.find((s) => re.test(s.name)));
  const hasCore = coreCols.every(Boolean) && new Set(coreCols.map((s) => s.id)).size === 4;
  const divCols = hasCore && !lower ? coreCols : data.subjects;
  const isLink = String(user.username || "").startsWith("link-");
  const canDivide = (boss || isLink) && divCols.length > 0;
  const lowerDiv = (n) => (n >= 500 ? "1" : n >= 400 ? "2" : n >= 300 ? "3" : n >= 200 ? "4" : "U");
  const info = {};
  const stats = {};
  const tally = { 1: 0, 2: 0, 3: 0, 4: 0, U: 0, missing: 0 };
  if (canDivide) {
    for (const l of data.learners) {
      let points = 0, filled = 0, total = 0;
      for (const s of divCols) {
        const v = cell(s.id, l.id);
        if (valid(v)) { points += POINTS[gradeFor(v)]; total += Number(v); filled++; }
      }
      const done = filled === divCols.length;
      const agg = lower || !done ? "" : hasCore ? points : Math.round((points / divCols.length) * 4);
      const div = !done ? "" : lower ? lowerDiv(total) : divisionFor(agg);
      stats[l.id] = { total: filled ? total : "", agg, div };
      info[l.id] = div;
      tally[div || "missing"]++;
    }
  }
  const finished = data.learners.filter((l) => stats[l.id]?.div);
  const positionOf = (l) => 1 + finished.filter((x) => stats[x.id].total > stats[l.id].total).length;
  const printRows = data.learners.map((l) => ({
    id: l.id, name: l.name, adm: l.adm,
    marks: data.subjects.map((s) => cell(s.id, l.id)),
    total: stats[l.id]?.total ?? "", agg: stats[l.id]?.agg ?? "", div: stats[l.id]?.div ?? "",
    pos: stats[l.id]?.div ? positionOf(l) : "",
  })).sort((x, y) => (x.pos || 9999) - (y.pos || 9999));
  const GRADE_LIST = ["D1", "D2", "C3", "C4", "C5", "C6", "P7", "P8", "F9"];
  const dist = data.subjects.map((s) => {
    const got = data.learners.map((l) => cell(s.id, l.id)).filter(valid).map(gradeFor);
    return { name: s.name, counts: GRADE_LIST.map((g) => got.filter((x) => x === g).length), total: got.length };
  });

  const block = (label, n, tone) => (
    <div key={label} className={`rounded-xl px-3 py-2 text-center ${tone}`}>
      <div className="text-xl font-semibold leading-tight">{n}</div>
      <div className="text-[11px] font-medium">{label}</div>
    </div>
  );

  const offlineNote = "No connection. Your marks are saved on this phone. Tap Send when you are back online.";
  const fail = (e) => setError(e instanceof TypeError ? offlineNote : e.message);

  const send = async () => {
    setMsg(""); setError("");
    if (bad) return setError(`${bad} mark(s) are not between 0 and 100. Fix the red cells first.`);
    if (!changes.length) return setMsg("Nothing new to send.");
    setBusy(true);
    try {
      const entries = changes.map((c) => ({ student_id: Number(c.stu), subject_id: Number(c.sub), marks: c.marks }));
      if (exam === "end") await api.post("/academics/exam-results", { term_id: Number(termId), entries });
      else await api.post("/academics/midterm-results", { term_id: Number(termId), set_number: Number(exam), entries });
      const next = JSON.parse(JSON.stringify(data));
      for (const c of changes) {
        next.marks[c.sub] = next.marks[c.sub] || {};
        next.marks[c.sub][c.stu] = c.marks;
      }
      setData(next);
      save(`${base}:cache`, next);
      setDraft({});
      setMsg(`Sent ${entries.length} mark(s).`);
      load();
    } catch (e) { fail(e); }
    setBusy(false);
  };

  const act = async (path, body, okMsg) => {
    setMsg(""); setError(""); setBusy(true);
    try {
      await api.post(path, body);
      await load();
      setMsg(okMsg);
    } catch (e) { fail(e); }
    setBusy(false);
  };
  const submit = () => {
    if (changes.length) return setError("Send your marks first, then submit.");
    act(`/marks/stream/${streamId}/submit`, { term_id: Number(termId), exam }, "Submitted. The admin can now check this sheet.");
  };
  const review = (action) => {
    if (action === "verify" && changes.length) return setError("Send your changes first.");
    const ask = action === "verify"
      ? "Verify this stream? Marks will be locked and reports can be printed."
      : "Return this stream to the teacher? It will be unlocked.";
    if (!window.confirm(ask)) return;
    act(`/marks/stream/${streamId}/review`, { term_id: Number(termId), exam, action },
      action === "verify" ? "Verified and locked." : "Returned to the teacher.");
  };

  const labels = /^p\.?\s*[123]$/i.test(data.stream.class_name) ? { 1: "Set One", 2: "Set Two", end: "Set Three" } : EXAMS;
  const title = `${data.stream.class_name} ${data.stream.name} · ${data.term_name || "Term"} · ${labels[exam] || exam}`;

  return (
    <div className="min-h-screen bg-canvas p-3 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-3">
        <div className="bg-surface rounded-2xl shadow-card p-4">
          <p className="text-xs text-muted">Novic Day and Boarding Primary School</p>
          <h1 className="text-lg font-semibold text-ink">{title}</h1>
          <div className="mt-2 flex gap-2">
            {Object.entries(labels).map(([k, name]) => (
              <a key={k} href={`?term=${termId}&exam=${k}`} className={k === exam ? btn : ghost}>{name}</a>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-3 py-1 font-medium ${TONE[status]}`}>{STATUS_TEXT[status]}</span>
            <span className={`rounded-full px-3 py-1 font-medium ${online ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
              {online ? "Online" : "Offline: marks are saved on this phone"}
            </span>
            {fromCache && <span className="rounded-full bg-gray-100 text-gray-700 px-3 py-1 font-medium">Showing the copy saved on this phone</span>}
            {changes.length > 0 && <span className="rounded-full bg-amber-100 text-amber-800 px-3 py-1 font-medium">{changes.length} not sent yet</span>}
            <span className="text-muted">{data.learners.length} learners</span>
          </div>
        </div>

        {data.learners.length > 0 && data.subjects.length > 0 && (
          <div className={`bg-surface rounded-2xl shadow-card p-4 space-y-3 ${canDivide ? "" : "hidden sm:block"}`}>
            {canDivide ? (
              <>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {block("Division 1", tally[1], DIV_TONE[1])}
                  {block("Division 2", tally[2], DIV_TONE[2])}
                  {block("Division 3", tally[3], DIV_TONE[3])}
                  {block("Division 4", tally[4], DIV_TONE[4])}
                  {block("Ungraded (U)", tally.U, DIV_TONE.U)}
                  {block("Missing marks", tally.missing, "bg-gray-100 text-gray-700")}
                </div>
                <p className="text-xs text-muted">
                  {lower ? "Total is out of 600 and Division follows the report card: 500 and above Division 1, 400 Division 2, 300 Division 3, 200 Division 4." : hasCore
                    ? "Division uses English, Maths, SST and Science. Learners missing any of these four are counted under Missing marks, not Ungraded."
                    : `This class does not have English, Maths, SST and Science, so divisions are worked out from all ${divCols.length} subjects on the sheet (average grade points x 4, same limits as the upper classes). Learners missing any subject are counted under Missing marks.`}
                </p>
              </>
            ) : (
              <p className="hidden sm:block text-xs text-muted">Divisions are shown to the admin and head teacher, who see every subject of the stream.</p>
            )}
          </div>
        )}

        {error && <div className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>}
        {msg && <div className="rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{msg}</div>}
        {!editable && !boss && <div className="rounded-lg bg-gray-50 text-gray-700 text-sm px-3 py-2">This sheet is locked. Ask the admin to return it if you need to change a mark.</div>}

        {data.subjects.length === 0 ? (
          <div className="bg-surface rounded-2xl shadow-card p-4 text-sm text-muted">
            No subjects are assigned to you in this class. Ask the admin to assign them on the Staff page.
          </div>
        ) : data.learners.length === 0 ? (
          <div className="bg-surface rounded-2xl shadow-card p-4 text-sm text-muted">No active learners in this stream.</div>
        ) : (
          <>
          <div className="sm:hidden space-y-3">
            {data.learners.map((l, r) => (
              <div key={l.id} className="bg-surface rounded-2xl shadow-card p-3">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <div className="font-medium text-ink leading-tight">{r + 1}. {l.name}</div>
                    <div className="text-xs text-muted">{l.adm}</div>
                  </div>
                  {canDivide && (
                    <div className="shrink-0 text-right text-xs">
                      <div className="text-muted">Total {stats[l.id].total === "" ? "-" : stats[l.id].total}{stats[l.id].agg !== "" ? ` · Agg ${stats[l.id].agg}` : ""}</div>
                      {info[l.id]
                        ? <span className={`rounded-full px-2 py-0.5 font-semibold ${DIV_TONE[info[l.id]]}`}>Div {info[l.id]}</span>
                        : <span className="text-muted">Div -</span>}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {data.subjects.map((s, c) => {
                    const v = cell(s.id, l.id);
                    const isBad = v !== "" && !valid(v);
                    const dirty = v !== "" && !isBad && (serverVal(s.id, l.id) === "" || Number(v) !== Number(serverVal(s.id, l.id)));
                    return (
                      <label key={s.id} className="block">
                        <span className="flex items-center justify-between gap-1 text-[11px] text-muted mb-0.5">
                          <span className="truncate">{s.name}</span><b>{gradeFor(v)}</b>
                        </span>
                        <input
                          id={`m-${r}-${c}`}
                          type="number"
                          inputMode="decimal"
                          enterKeyHint="next"
                          min="0"
                          max="100"
                          disabled={!editable || busy}
                          value={v}
                          onChange={(e) => setCell(s.id, l.id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              const next = c + 1 < data.subjects.length ? `m-${r}-${c + 1}` : `m-${r + 1}-0`;
                              document.getElementById(next)?.focus();
                            }
                          }}
                          className={`w-full scroll-my-24 rounded-xl border px-3 py-2.5 text-base text-center disabled:bg-gray-50 ${
                            isBad ? "border-red-500 bg-red-50" : dirty ? "border-amber-400 bg-amber-50" : "border-gray-200"
                          }`}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="hidden sm:block bg-surface rounded-2xl shadow-card overflow-auto max-h-[70vh]">
            <table className="text-sm border-separate border-spacing-0">
              <thead>
                <tr>
                  <th className="sticky left-0 top-0 z-20 bg-gray-50 text-left px-3 py-2 border-b border-gray-200 min-w-[11rem]">Learner</th>
                  {data.subjects.map((s) => (
                    <th key={s.id} className="sticky top-0 z-10 bg-gray-50 px-2 py-2 border-b border-gray-200 text-xs font-semibold min-w-[5rem]">{s.name}</th>
                  ))}
                  {canDivide && ["Total", ...(lower ? [] : ["Agg"]), "Div"].map((h) => (
                    <th key={h} className="sticky top-0 z-10 bg-gray-100 px-2 py-2 border-b border-gray-200 text-xs font-semibold min-w-[3.5rem]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.learners.map((l, r) => (
                  <tr key={l.id}>
                    <td className="sticky left-0 z-10 bg-white px-3 py-1.5 border-b border-gray-100">
                      <div className="font-medium text-ink">{r + 1}. {l.name}</div>
                      <div className="text-xs text-muted">{l.adm}</div>
                    </td>
                    {data.subjects.map((s, c) => {
                      const v = cell(s.id, l.id);
                      const isBad = v !== "" && !valid(v);
                      const dirty = v !== "" && !isBad && (serverVal(s.id, l.id) === "" || Number(v) !== Number(serverVal(s.id, l.id)));
                      return (
                        <td key={s.id} className="px-1 py-1 border-b border-gray-100 text-center">
                          <input
                            id={`c-${r}-${c}`}
                            type="number"
                            inputMode="decimal"
                            enterKeyHint="next"
                            min="0"
                            max="100"
                            disabled={!editable || busy}
                            value={v}
                            onChange={(e) => setCell(s.id, l.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                document.getElementById(`c-${r + 1}-${c}`)?.focus();
                              }
                            }}
                            className={`w-16 rounded-lg border px-2 py-1.5 text-center disabled:bg-gray-50 ${
                              isBad ? "border-red-500 bg-red-50" : dirty ? "border-amber-400 bg-amber-50" : "border-gray-200"
                            }`}
                          />
                          <div className="text-[10px] font-semibold text-muted h-3">{gradeFor(v)}</div>
                        </td>
                      );
                    })}
                    {canDivide && (
                      <td className="px-2 py-1 border-b border-gray-100 text-center bg-gray-50 font-semibold">{stats[l.id].total === "" ? "-" : stats[l.id].total}</td>
                    )}
                    {canDivide && !lower && (
                      <td className="px-2 py-1 border-b border-gray-100 text-center bg-gray-50 font-semibold">{stats[l.id].agg === "" ? "-" : stats[l.id].agg}</td>
                    )}
                    {canDivide && (
                      <td className="px-2 py-1 border-b border-gray-100 text-center bg-gray-50">
                        {info[l.id]
                          ? <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${DIV_TONE[info[l.id]]}`}>{info[l.id]}</span>
                          : <span className="text-muted">-</span>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        <div className="bg-surface rounded-2xl shadow-card p-3 sm:p-4 overflow-x-auto">
          <h2 className="text-sm font-semibold mb-2">Grades per subject</h2>
          <table className="w-full text-[10px] sm:text-xs text-center">
            <thead><tr><th className="border px-0.5 py-1 sm:p-1 text-left max-w-[4.5rem] sm:max-w-none truncate sm:whitespace-normal">Subject</th>
              {["D1","D2","C3","C4","C5","C6","P7","P8","F9","Total"].map((g) => <th key={g} className="border px-0.5 py-1 sm:p-1">{g}</th>)}
            </tr></thead>
            <tbody>{data.subjects.map((s) => {
              const got = data.learners.map((l) => cell(s.id, l.id)).filter(valid).map(gradeFor);
              return (<tr key={s.id}><td className="border px-0.5 py-1 sm:p-1 text-left max-w-[4.5rem] sm:max-w-none truncate sm:whitespace-normal">{s.name}</td>
                {["D1","D2","C3","C4","C5","C6","P7","P8","F9"].map((g) => <td key={g} className="border px-0.5 py-1 sm:p-1">{got.filter((x) => x === g).length}</td>)}
                <td className="border px-0.5 py-1 sm:p-1 font-semibold">{got.length}</td></tr>);
            })}</tbody>
          </table>
        </div>

        <ClassList title={title} subjects={data.subjects} rows={printRows} dist={dist} showAgg={canDivide && !lower} showDiv={canDivide} />

        <div className="sticky bottom-0 z-30 -mx-3 sm:mx-0 px-3 sm:px-0 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0 bg-canvas/95 sm:bg-transparent border-t border-gray-200 sm:border-0 flex flex-wrap gap-2">
          {data.learners.length > 0 && data.subjects.length > 0 && (
            <button className={ghost} onClick={() => window.print()}>Print class list</button>
          )}
          {editable && data.subjects.length > 0 && (
            <button className={btn} disabled={busy || !online || changes.length === 0} onClick={send}>
              Send marks{changes.length ? ` (${changes.length})` : ""}
            </button>
          )}
          {!boss && status === "open" && data.subjects.length > 0 && (
            <button className={ghost} disabled={busy || !online} onClick={submit}>Submit to admin</button>
          )}
          {boss && status !== "verified" && (
            <button className={btn} disabled={busy || !online} onClick={() => review("verify")}>Verify</button>
          )}
          {boss && status !== "open" && (
            <button className={ghost} disabled={busy || !online} onClick={() => review("return")}>Return to teacher</button>
          )}
          {boss && status === "verified" && (
            <a className={btn} target="_blank" rel="noreferrer" href={`/print/report/s${streamId}?term=${termId}`}>Print reports</a>
          )}
        </div>
        {!online && <p className="text-xs text-muted">Keep typing. Marks are saved on this phone. Send and Submit work again when the connection returns.</p>}
      </div>
    </div>
  );
}
