import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

const box = "rounded-lg border border-gray-200 px-3 py-2 text-sm bg-white";
const btn = "rounded-lg bg-school text-white px-4 py-2 text-sm";

export default function MarksPanel({ termId, exam, subjectId, onLock }) {
  const boss = ["admin", "head_teacher"].includes(useAuth().user.role);
  const [state, setState] = useState("");
  const [data, setData] = useState(null);
  const [note, setNote] = useState("");
  const [n, setN] = useState(0);

  useEffect(() => {
    let stale = false;
    setState(""); onLock(true);
    if (!termId || !subjectId) return;
    api.get(`/marks/status/${termId}/${exam}/${subjectId}`)
      .then((r) => { if (!stale) { setState(r.status); onLock(r.status !== "open"); } })
      .catch((e) => setNote(e.message));
    return () => { stale = true; };
  }, [termId, exam, subjectId, n]);
  useEffect(() => {
    if (boss && termId) api.get(`/marks/admin/${termId}/${exam}`).then(setData).catch((e) => setNote(e.message));
  }, [termId, exam, n]);

  const send = (path, body) => {
    setNote("");
    return api.post(path, body).then(() => setN((x) => x + 1)).catch((e) => setNote(e.message));
  };
  const act = (action) => send("/marks/status", { term_id: Number(termId), exam, subject_id: Number(subjectId), action });

  return (
    <div className="mt-4 space-y-3 text-sm">
      {note && <p className="text-red-700">{note}</p>}
      {state && (
        <div className="flex items-center gap-2">
          <span>Status: <b>{state}</b></span>
          {state === "open" && <button className={btn} onClick={() => act("submit")}>Submit (save marks first)</button>}
          {boss && state === "submitted" && <button className={btn} onClick={() => act("approve")}>Approve</button>}
          {boss && state !== "open" && <button className={box} onClick={() => act("return")}>Return to teacher</button>}
        </div>
      )}
    </div>
  );
}
