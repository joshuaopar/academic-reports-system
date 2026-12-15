import { useEffect, useState } from "react";
import { api } from "../../api/client";

const KINDS = {
  holiday: ["Holiday", "bg-red-500", "text-red-700"],
  exam: ["Exams", "bg-amber-500", "text-amber-700"],
  event: ["Event", "bg-blue-500", "text-blue-700"],
  school: ["Opening or closing", "bg-green-600", "text-green-700"],
};
const TINT = ["bg-blue-50", "bg-green-50", "bg-purple-50"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const box = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";
const panel = "bg-surface border border-gray-200 rounded-xl p-4";
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const pretty = (s) => new Date(s + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export default function CalendarTab() {
  const now = new Date();
  const today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const [years, setYears] = useState([]);
  const [events, setEvents] = useState([]);
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [picked, setPicked] = useState(today);
  const [form, setForm] = useState({ title: "", kind: "event" });
  const [newYear, setNewYear] = useState("");
  const [note, setNote] = useState("");
  const load = () => Promise.all([api.get("/calendar"), api.get("/calendar/events")]).then(([c, e]) => { setYears(c); setEvents(e); }).catch((e) => setNote(e.message));
  useEffect(() => { load(); }, []);
  const run = (request, after) => { setNote(""); request.then(() => { after?.(); load(); }).catch((e) => setNote(e.message)); };

  const terms = years.slice().reverse().flatMap((y) => y.terms.map((t) => ({ ...t, year: y.year })));
  const termAt = (d) => terms.find((t) => t.start_date && t.end_date && t.start_date <= d && d <= t.end_date);
  const tint = (d) => { const t = termAt(d); return t ? TINT[(Number(t.name.match(/\d/)?.[0] || 1) - 1) % 3] : ""; };
  const onDay = (d) => events.filter((e) => e.day === d);
  const first = (new Date(cursor.y, cursor.m, 1).getDay() + 6) % 7;
  const count = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const move = (n) => { const d = new Date(cursor.y, cursor.m + n, 1); setCursor({ y: d.getFullYear(), m: d.getMonth() }); };
  const here = termAt(picked);
  const thisYear = years.find((y) => y.year === cursor.y);

  const dates = (t, key, value) => run(api.post(`/calendar/term/${t.id}`, { start_date: t.start_date, end_date: t.end_date, [key]: value || null }));

  return (
    <div className="p-4 sm:p-8 max-w-6xl">
      <h1 className="text-xl font-semibold text-ink">School Calendar</h1>
      <p className="text-muted text-sm mb-4">Click a day to mark a holiday, exam or event. Terms are shaded.</p>
      {note && <p className="text-sm mb-3 text-red-700">{note}</p>}
      <div className="grid lg:grid-cols-[1fr_20rem] gap-4 items-start">
        <div className={panel}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-ink text-lg">{MONTHS[cursor.m]} {cursor.y}</h2>
            <div className="flex gap-2">
              <button className={box} aria-label="Previous month" onClick={() => move(-1)}>&lsaquo;</button>
              <button className={box} onClick={() => { setCursor({ y: now.getFullYear(), m: now.getMonth() }); setPicked(today); }}>Today</button>
              <button className={box} aria-label="Next month" onClick={() => move(1)}>&rsaquo;</button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-xs uppercase text-muted mb-1">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((n, i) => {
              if (!n) return <div key={i} />;
              const d = iso(cursor.y, cursor.m, n);
              const list = onDay(d);
              return (
                <button key={d} type="button" onClick={() => setPicked(d)} aria-label={pretty(d)}
                  className={`h-16 rounded-lg border p-1 text-left align-top transition ${tint(d) || "bg-white"} ${picked === d ? "border-school ring-2 ring-school/30" : "border-gray-200 hover:border-gray-400"}`}>
                  <span className={`text-sm ${d === today ? "bg-school text-white rounded-full px-1.5 py-0.5" : "text-ink"}`}>{n}</span>
                  <span className="mt-0.5 flex flex-wrap gap-0.5">
                    {list.slice(0, 4).map((e) => <i key={e.id} title={e.title} className={`block w-2 h-2 rounded-full ${KINDS[e.kind]?.[1]}`} />)}
                  </span>
                  {list[0] && <span className="hidden sm:block text-[10px] leading-tight truncate text-ink">{list[0].title}</span>}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-muted">
            {Object.values(KINDS).map(([label, dot]) => <span key={label} className="flex items-center gap-1"><i className={`w-2 h-2 rounded-full ${dot}`} />{label}</span>)}
          </div>
        </div>

        <div className="space-y-4">
          <div className={panel}>
            <h2 className="font-semibold text-ink">{pretty(picked)}</h2>
            <p className="text-xs text-muted mb-2">{here ? `${here.name} ${here.year}` : "Outside the terms"}</p>
            {onDay(picked).map((e) => (
              <div key={e.id} className="flex items-center gap-2 py-1.5 border-t border-gray-100 text-sm">
                <i className={`w-2 h-2 rounded-full ${KINDS[e.kind]?.[1]}`} />
                <span className="flex-1">{e.title}</span>
                <button className="text-xs text-red-700" onClick={() => run(api.post(`/calendar/events/${e.id}/delete`, {}))}>Remove</button>
              </div>
            ))}
            <div className="mt-2 space-y-2">
              <input className={`${box} w-full`} placeholder="What is happening? e.g. Sports day" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <div className="flex gap-2">
                <select className={`${box} flex-1`} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  {Object.entries(KINDS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
                </select>
                <button className="rounded-lg bg-school text-white px-4 py-2 text-sm font-medium"
                  onClick={() => run(api.post("/calendar/events", { day: picked, ...form }), () => setForm({ ...form, title: "" }))}>Mark day</button>
              </div>
            </div>
          </div>

          <div className={panel}>
            <h2 className="font-semibold text-ink mb-1">Terms {cursor.y}</h2>
            {!thisYear && <p className="text-sm text-muted">No terms for {cursor.y} yet.</p>}
            {thisYear?.terms.map((t) => (
              <div key={t.id} className="py-2 border-t border-gray-100 text-sm">
                <div className="flex items-center justify-between mb-1">
                  <b>{t.name}</b>
                  {t.is_current
                    ? <span className="rounded-full bg-green-50 text-green-700 px-2 py-0.5 text-xs font-medium">Current</span>
                    : <button className="text-xs text-school font-medium" onClick={() => run(api.post(`/calendar/current/${t.id}`, {}))}>Make current</button>}
                </div>
                <div className="flex gap-2">
                  <input className={`${box} flex-1 min-w-0`} type="date" aria-label={`${t.name} starts`} defaultValue={t.start_date || ""} onBlur={(e) => e.target.value !== (t.start_date || "") && dates(t, "start_date", e.target.value)} />
                  <input className={`${box} flex-1 min-w-0`} type="date" aria-label={`${t.name} ends`} defaultValue={t.end_date || ""} onBlur={(e) => e.target.value !== (t.end_date || "") && dates(t, "end_date", e.target.value)} />
                </div>
              </div>
            ))}
            <div className="flex gap-2 mt-3">
              <input className={`${box} flex-1 min-w-0`} type="number" placeholder="Add year, e.g. 2027" value={newYear} onChange={(e) => setNewYear(e.target.value)} />
              <button className={box} onClick={() => run(api.post("/calendar/year", { year: newYear }), () => setNewYear(""))}>Add</button>
            </div>
          </div>
        </div>
      </div>

      <div className={`${panel} mt-4`}>
        <h2 className="font-semibold text-ink mb-2">Special days by term</h2>
        {!events.length && <p className="text-sm text-muted">No special days marked yet.</p>}
        {[...terms.filter((t) => events.some((e) => termAt(e.day)?.id === t.id)), null].map((t) => {
          const list = events.filter((e) => (t ? termAt(e.day)?.id === t.id : !termAt(e.day)));
          if (!list.length) return null;
          return (
            <div key={t ? t.id : "none"} className="mb-3">
              <p className="text-xs uppercase tracking-wide text-muted mb-1">{t ? `${t.name} ${t.year}` : "Outside the terms"}</p>
              {list.map((e) => (
                <button key={e.id} className="flex w-full items-center gap-3 py-1 text-sm text-left hover:bg-gray-50 rounded" onClick={() => { const d = new Date(e.day + "T00:00:00"); setCursor({ y: d.getFullYear(), m: d.getMonth() }); setPicked(e.day); }}>
                  <i className={`w-2 h-2 rounded-full ${KINDS[e.kind]?.[1]}`} />
                  <span className="w-32 text-muted">{new Date(e.day + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                  <span className={KINDS[e.kind]?.[2]}>{e.title}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
