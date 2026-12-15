import { useEffect, useState } from "react";
import { api } from "../../api/client";

const MARKS = [["present", "Present", "bg-green-600"], ["absent", "Absent", "bg-red-600"], ["late", "Late", "bg-amber-500"]];
const box = "rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-white";
const today = () => new Date().toLocaleDateString("en-CA");
const safe = (t) => String(t ?? "").replace(/[<>&]/g, "");

export default function DailyRegister() {
  const [base, setBase] = useState({ streams: [], classes: [], terms: [], students: [] });
  const [termId, setTermId] = useState("");
  const [streamId, setStreamId] = useState("");
  const [date, setDate] = useState(today());
  const [day, setDay] = useState({ date: "", rows: [] });
  const [edits, setEdits] = useState({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fail = (e) => setMsg(e.message);

  useEffect(() => {
    Promise.all(["/academic/streams", "/academic/classes", "/academics/term-years", "/students"].map((u) => api.get(u)))
      .then(([streams, classes, terms, students]) => {
        setBase({ streams, classes, terms, students: students.filter((s) => s.is_active) });
        setTermId(String((terms.find((t) => t.is_current) || terms[0])?.id || ""));
      }).catch(fail);
  }, []);
  useEffect(() => {
    let stale = false;
    setEdits({}); setMsg("");
    api.get(`/attendance?date=${date}`).then((rows) => { if (!stale) setDay({ date, rows }); }).catch(fail);
    return () => { stale = true; };
  }, [date]);

  const ready = day.date === date;
  const saved = Object.fromEntries((ready ? day.rows : []).map((r) => [r.student_id, r]));
  const classOf = (s) => base.classes.find((c) => c.id === s.school_class_id);
  const label = (s) => `${classOf(s)?.name || ""} ${s.name}`;
  const streams = [...base.streams].sort((a, b) => label(a).localeCompare(label(b)));
  const inStream = (id) => base.students.filter((s) => String(s.stream_id) === String(id)).sort((a, b) => a.full_name.localeCompare(b.full_name));
  const learners = inStream(streamId);
  const statusOf = (s) => edits[s.id]?.status || saved[s.id]?.status || "present";
  const reasonOf = (s) => edits[s.id]?.reason ?? saved[s.id]?.reason ?? "";
  const edit = (s, change) => { setMsg(""); setEdits((e) => ({ ...e, [s.id]: { status: statusOf(s), reason: reasonOf(s), ...change } })); };

  const count = (list, st) => list.filter((s) => saved[s.id]?.status === st).length;
  const done = (s) => inStream(s.id).length > 0 && inStream(s.id).every((x) => saved[x.id]);
  const waiting = streams.filter((s) => inStream(s.id).length && !done(s));
  const sexes = [["Boys", /^m/i], ["Girls", /^f/i]].map(([name, re]) => [name, base.students.filter((s) => re.test(s.gender || ""))]).filter((x) => x[1].length);

  async function save() {
    if (!termId) return setMsg("Choose a term.");
    setBusy(true);
    try {
      await api.post("/attendance/mark", {
        term_id: Number(termId), date,
        entries: learners.map((s) => ({ student_id: s.id, status: statusOf(s), reason: statusOf(s) === "absent" ? reasonOf(s) || undefined : undefined })),
      });
      setDay({ date, rows: await api.get(`/attendance?date=${date}`) });
      setEdits({});
      setMsg(`Register saved for ${learners.length} learner(s).`);
    } catch (e) { fail(e); }
    setBusy(false);
  }

  async function printTerm() {
    const win = window.open("", "_blank");
    if (!win) return setMsg("Allow pop-ups to print.");
    try {
      const rows = await api.get(`/attendance?term_id=${termId}`);
      const term = base.terms.find((t) => String(t.id) === String(termId));
      const stream = streams.find((s) => String(s.id) === String(streamId));
      const body = learners.map((s, i) => {
        const mine = rows.filter((r) => r.student_id === s.id);
        const n = (st) => mine.filter((r) => r.status === st).length;
        return `<tr><td>${i + 1}</td><td>${safe(s.admission_number)}</td><td>${safe(s.full_name)}</td><td>${n("present")}</td><td>${n("late")}</td><td>${n("absent")}</td><td>${n("excused")}</td><td>${mine.length}</td></tr>`;
      }).join("");
      win.document.write(`<title>Term register</title><style>body{font-family:serif}table{width:100%;border-collapse:collapse}th,td{border:1px solid #333;padding:4px}h2,h3{text-align:center}</style>
        <h2>NOVIC DAY AND BOARDING PRIMARY SCHOOL</h2><h3>Attendance Register: ${safe(label(stream))}, ${safe(term?.name)} ${safe(term?.year)}</h3>
        <table><tr><th>No</th><th>Adm No</th><th>Name</th><th>Present</th><th>Late</th><th>Absent</th><th>Excused</th><th>Days</th></tr>${body}</table>`);
      win.document.close();
      win.print();
    } catch (e) { win.close(); fail(e); }
  }

  return (
    <div className="bg-surface rounded-2xl shadow-card p-4 sm:p-5 mb-6">
      <h2 className="text-sm font-semibold text-ink mb-3">Daily Register</h2>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <input type="date" className={box} value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <select className={box} value={termId} onChange={(e) => setTermId(e.target.value)}>
          {base.terms.map((t) => <option key={t.id} value={t.id}>{t.name} {t.year}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap gap-2 mb-3">
        {streams.map((s) => (
          <button key={s.id} type="button" onClick={() => { setStreamId(s.id); setEdits({}); setMsg(""); }}
            className={`px-4 py-2 rounded-xl text-sm font-medium border ${String(streamId) === String(s.id) ? "bg-school text-white" : done(s) ? "bg-green-50 text-green-700" : "bg-white text-ink"}`}>
            {label(s)}{done(s) ? " ✓" : ""}
          </button>
        ))}
      </div>
      <p className="text-sm text-ink mb-1">
        Saved: <b>{count(base.students, "present")}</b> present, <b>{count(base.students, "late")}</b> late, <b>{count(base.students, "absent")}</b> absent, <b>{count(base.students, "excused")}</b> excused
      </p>
      {sexes.map(([name, list]) => <p key={name} className="text-xs text-muted">{name}: {count(list, "present") + count(list, "late")} in school, {count(list, "absent")} absent</p>)}
      <p className="text-xs text-muted mb-3">Not yet submitted: {waiting.map(label).join(", ") || "none"}</p>

      {learners.map((s) => (
        <div key={s.id} className="flex flex-wrap items-center gap-3 py-3 border-t border-gray-100">
          {s.photo_url
            ? <img src={`${import.meta.env.VITE_API_URL}${s.photo_url}`} alt="" className="w-11 h-11 rounded-full object-cover" />
            : <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center font-semibold">{s.full_name[0]}</div>}
          <div className="flex-1 min-w-[140px]">
            <div className="text-sm font-medium text-ink">{s.full_name}</div>
            <div className="text-xs text-muted">{s.admission_number}{statusOf(s) === "excused" ? " · Excused (approved leave)" : ""}</div>
          </div>
          <div className="flex gap-1 w-full sm:w-auto">
            {MARKS.map(([key, text, color]) => (
              <button key={key} type="button" disabled={!ready} onClick={() => edit(s, { status: key })}
                className={`flex-1 sm:flex-none px-4 py-2.5 rounded-lg text-sm font-medium ${statusOf(s) === key ? `${color} text-white` : "bg-gray-100 text-ink"}`}>{text}</button>
            ))}
          </div>
          {statusOf(s) === "absent" && (
            <select className={`${box} w-full`} value={reasonOf(s)} onChange={(e) => edit(s, { reason: e.target.value })}>
              <option value="">Reason (optional)</option>
              {["sick", "family", "unexcused", "other"].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          )}
        </div>
      ))}

      {msg && <p className="text-sm text-ink my-2">{msg}</p>}
      {learners.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          <button type="button" disabled={busy || !ready} onClick={save} className="bg-school text-white rounded-xl px-5 py-3 text-sm font-medium disabled:opacity-50">Save register</button>
          <button type="button" onClick={printTerm} className="border border-gray-200 rounded-xl px-5 py-3 text-sm font-medium">Print term register</button>
        </div>
      )}
      {streamId && !learners.length && <p className="text-sm text-muted">No active learners in this stream.</p>}
    </div>
  );
}
