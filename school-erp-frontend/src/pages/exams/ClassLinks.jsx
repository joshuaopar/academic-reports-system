import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

export default function ClassLinks({ termId, exam }) {
  const boss = ["admin", "head_teacher"].includes(useAuth().user.role);
  const [links, setLinks] = useState([]);
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(null);
  const load = () => api.get("/marks/links").then(setLinks).catch((e) => setNote(e.message));
  useEffect(() => { if (boss) load(); }, [boss]);

  if (!boss || !termId) return null;
  const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const copy = (e) => {
    const input = e.target.parentNode.querySelector("input");
    input.select();
    document.execCommand("copy");
    e.target.textContent = "Copied";
  };
  const renew = (id) => {
    if (sure !== id) return setSure(id);
    setSure(null);
    api.post(`/marks/links/${id}/reset`, {}).then(load).catch((e) => setNote(e.message));
  };

  return (
    <details className="bg-surface rounded-2xl shadow-card p-4 my-4 text-sm">
      <summary className="font-semibold cursor-pointer">Links for class teachers</summary>
      <p className="my-2 text-muted">Each link opens that class's marks sheet with no sign-in. Send it only to that class teacher.</p>
      {local && <p className="my-2 text-red-700">These links only work on this computer. Open the live site, then copy them.</p>}
      {note && <p className="my-2 text-red-700">{note}</p>}
      {links.map((s) => {
        const url = `${window.location.origin}/sheet/${s.id}?term=${termId}&exam=${exam}&k=${s.token}`;
        return (
          <div key={s.id} className="flex flex-wrap items-center gap-2 py-1">
            <b className="w-16 shrink-0">{s.name}</b>
            <input readOnly value={url} onFocus={(e) => e.target.select()} className="flex-1 min-w-[10rem] rounded-lg border border-gray-200 px-2 py-1.5" />
            <button className="rounded-lg bg-school text-white px-3 py-1.5" onClick={copy}>Copy</button>
            {!local && (
              <a className="text-school font-medium" target="_blank" rel="noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(`Enter ${s.name} marks here: ${url}`)}`}>WhatsApp</a>
            )}
            <button className="text-xs text-red-700" onClick={() => renew(s.id)}>{sure === s.id ? "Sure? The old link stops" : "New link"}</button>
          </div>
        );
      })}
      {links.length === 0 && !note && <p className="my-2 text-muted">No streams found. Create streams in Academic first.</p>}
    </details>
  );
}
