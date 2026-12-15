import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

export default function ClassLinks({ termId, exam }) {
  const boss = ["admin", "head_teacher"].includes(useAuth().user.role);
  const [streams, setStreams] = useState([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!boss || !termId) return;
    setNote("");
    api.get(`/marks/stream-status/${termId}/${exam}`).then(setStreams).catch((e) => setNote(e.message));
  }, [boss, termId, exam]);

  if (!boss || !termId) return null;
  const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const copy = (e) => {
    const input = e.target.parentNode.querySelector("input");
    input.select();
    document.execCommand("copy");
    e.target.textContent = "Copied";
  };

  return (
    <details className="bg-surface rounded-2xl shadow-card p-4 my-4 text-sm">
      <summary className="font-semibold cursor-pointer">Stream links for teachers</summary>
      {local && <p className="my-2 text-red-700">These links only work on this Mac. Open the ERP using its Wi-Fi address, then copy them.</p>}
      {note && <p className="my-2 text-red-700">{note}</p>}
      {streams.map((s) => {
        const url = `${window.location.origin}/sheet/${s.id}?term=${termId}&exam=${exam}`;
        return (
          <div key={s.id} className="flex items-center gap-2 py-1">
            <b className="w-16 shrink-0">{s.name}</b>
            <input readOnly value={url} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 rounded-lg border border-gray-200 px-2 py-1.5" />
            <button className="rounded-lg bg-school text-white px-3 py-1.5" onClick={copy}>Copy</button>
            {!local && (
              <a className="text-school font-medium" target="_blank" rel="noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(`Enter ${s.name} marks here: ${url}`)}`}>WhatsApp</a>
            )}
          </div>
        );
      })}
      {streams.length === 0 && !note && <p className="my-2 text-muted">No streams found. Create streams in Academic first.</p>}
    </details>
  );
}
