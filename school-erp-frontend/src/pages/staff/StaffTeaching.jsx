import { useState } from "react";
import { api } from "../../api/client";

const box = "rounded-lg border border-gray-200 px-3 py-2 text-sm bg-white";
const chip = (on) =>
  `flex items-center gap-2 rounded-lg border px-3 py-1.5 cursor-pointer ${
    on ? "border-school bg-blue-50" : "border-gray-200 bg-white"
  }`;

// Group subjects under their class (P1, P2, ...) using the class names found in the streams
function groupSubjects(data) {
  const classes = [
    ...new Set(
      data.streams
        .map((s) => s.name.split(" ").slice(0, -1).join(" "))
        .filter(Boolean)
    ),
  ].sort((a, b) => b.length - a.length);
  const groups = [];
  for (const s of data.subjects) {
    const cls = classes.find((c) => s.name.startsWith(c + " ")) || "Other";
    let g = groups.find((x) => x.cls === cls);
    if (!g) {
      g = { cls, items: [] };
      groups.push(g);
    }
    g.items.push({ id: s.id, label: cls === "Other" ? s.name : s.name.slice(cls.length + 1) });
  }
  return groups;
}

export default function StaffAssign({ data, staffId, onChange, onDone }) {
  const [form, setForm] = useState({ username: "", password: "" });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (!data) return <p className="text-sm text-muted">Loading...</p>;
  const t = data.staff.find((s) => s.id === staffId);
  if (!t) {
    return (
      <div className="text-sm">
        <p className="text-red-700 mb-2">Only staff with the role Teacher or Class teacher can be assigned classes and subjects.</p>
        <button type="button" className="rounded-lg bg-school text-white px-5 py-2" onClick={onDone}>Done</button>
      </div>
    );
  }

  const run = async (p) => {
    setNote("");
    setBusy(true);
    try {
      await p;
      await onChange();
    } catch (e) {
      setNote(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="text-sm">
      <p className="font-semibold text-ink mb-2">Assign classes and subjects: {t.name}</p>
      {note && <p className="mb-2 rounded-lg bg-red-50 text-red-700 px-3 py-2">{note}</p>}

      <p className="font-semibold mt-3 mb-1">Class teacher of</p>
      <div className="flex flex-wrap gap-2">
        {data.streams.map((s) => {
          const mine = s.teacher === t.id;
          const other = s.teacher && !mine ? data.staff.find((x) => x.id === s.teacher)?.name || "another teacher" : null;
          return (
            <label key={s.id} className={chip(mine)}>
              <input
                type="checkbox"
                disabled={busy}
                checked={mine}
                onChange={() => run(api.patch(`/academic/streams/${s.id}`, { class_teacher_id: mine ? null : t.id }))}
              />
              <span>
                {s.name}
                {other && <span className="text-xs text-muted"> (now {other})</span>}
              </span>
            </label>
          );
        })}
        {data.streams.length === 0 && <p className="text-muted">No classes created yet.</p>}
      </div>

      <p className="font-semibold mt-4 mb-1">Subjects taught</p>
      {!t.username ? (
        <div className="rounded-lg bg-gray-50 p-3">
          <p className="mb-2 text-muted">Create a login for {t.name} first (password of 8 or more characters), then tick the subjects.</p>
          <div className="flex flex-wrap gap-2">
            {["username", "password"].map((k) => (
              <input
                key={k}
                className={box}
                placeholder={k}
                type={k === "password" ? "password" : "text"}
                autoComplete="new-password"
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              />
            ))}
            <button
              type="button"
              disabled={busy}
              className="rounded-lg bg-school text-white px-4 py-2"
              onClick={() => run(api.post("/marks/login", { staff_id: t.id, ...form }))}
            >
              Create login
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mb-2 text-muted">Signs in as <b className="text-ink">{t.username}</b></p>
          {groupSubjects(data).map((g) => (
            <div key={g.cls} className="mb-3">
              <p className="text-xs font-semibold text-muted uppercase mb-1">{g.cls}</p>
              <div className="flex flex-wrap gap-2">
                {g.items.map((s) => (
                  <label key={s.id} className={chip(t.subjects.includes(s.id))}>
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={t.subjects.includes(s.id)}
                      onChange={() => run(api.post("/marks/assign", { user_id: t.user_id, subject_id: s.id }))}
                    />
                    {s.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
          {data.subjects.length === 0 && <p className="text-muted">No subjects created yet.</p>}
        </>
      )}

      <button type="button" className="mt-3 rounded-lg bg-school text-white px-5 py-2" onClick={onDone}>
        Done
      </button>
    </div>
  );
}

export function Teaching({ data, id }) {
  const t = data?.staff.find((s) => s.id === id);
  if (!t) return null;
  const subjects = data.subjects.filter((s) => t.subjects.includes(s.id)).map((s) => s.name).join(", ");
  const classes = data.streams.filter((s) => s.teacher === id).map((s) => s.name).join(", ");
  return (
    <div className="mt-1 text-xs text-ink">
      <p>Subjects: {subjects || "none yet"}</p>
      {classes && <p>Class teacher of: {classes}</p>}
    </div>
  );
}
