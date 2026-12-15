import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

const btn = "rounded-lg bg-school text-white px-3 py-1.5 text-xs font-medium";
const ghost = "rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-ink";
const TONE = {
  open: "bg-gray-100 text-gray-700",
  submitted: "bg-amber-100 text-amber-800",
  verified: "bg-green-100 text-green-800",
};

export default function StreamReview({ termId, exam }) {
  const boss = ["admin", "head_teacher"].includes(useAuth().user.role);
  const [rows, setRows] = useState([]);
  const [note, setNote] = useState("");
  const [n, setN] = useState(0);

  useEffect(() => {
    if (!boss || !termId) return;
    setNote("");
    api.get(`/marks/stream-status/${termId}/${exam}`).then(setRows).catch((e) => setNote(e.message));
  }, [boss, termId, exam, n]);

  if (!boss || !termId) return null;

  const act = (s, action) => {
    const ask = action === "verify"
      ? `Verify ${s.name}? Marks will be locked and reports can be printed.`
      : `Return ${s.name} to the teacher? It will be unlocked for changes.`;
    if (!window.confirm(ask)) return;
    setNote("");
    api.post(`/marks/stream/${s.id}/review`, { term_id: Number(termId), exam, action })
      .then(() => setN((x) => x + 1))
      .catch((e) => setNote(e.message));
  };

  return (
    <details className="bg-surface rounded-2xl shadow-card p-4 my-4 text-sm" onToggle={(e) => e.target.open && setN((x) => x + 1)}>
      <summary className="font-semibold cursor-pointer">Check, verify and print by stream</summary>
      <p className="text-muted my-2">Open a sheet to check the marks, then verify it. Reports can be printed once a stream is verified.</p>
      {note && <p className="text-red-700 mb-2">{note}</p>}
      {rows.map((s) => (
        <div key={s.id} className="flex flex-wrap items-center gap-2 py-2 border-t border-gray-100">
          <div className="flex-1 min-w-[10rem]">
            <b>{s.name}</b> <span className="text-muted text-xs">{s.learners} learners</span>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${TONE[s.status] || TONE.open}`}>{s.status}</span>
          <a className={ghost} target="_blank" rel="noreferrer" href={`/sheet/${s.id}?term=${termId}&exam=${exam}`}>Check sheet</a>
          {s.status !== "verified" && <button className={btn} onClick={() => act(s, "verify")}>Verify</button>}
          {s.status !== "open" && <button className={ghost} onClick={() => act(s, "return")}>Return</button>}
          {s.status === "verified"
            ? <a className={btn} target="_blank" rel="noreferrer" href={`/print/report/s${s.id}?term=${termId}`}>Print reports</a>
            : <span className="text-xs text-muted">Verify to print</span>}
        </div>
      ))}
      {rows.length === 0 && !note && <p className="text-muted">No streams found.</p>}
    </details>
  );
}
