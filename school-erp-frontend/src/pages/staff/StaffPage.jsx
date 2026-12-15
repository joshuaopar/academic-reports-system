import { useEffect, useState } from "react";
import { api } from "../../api/client";

const ROLES = [["teacher", "Teacher"], ["class_teacher", "Class teacher"]];
const TEACHING_ROLES = ["teacher", "class_teacher"];
const PROTECTED = ["admin", "head_teacher"];
const field = "rounded-lg border border-gray-200 px-3 py-2 text-sm bg-white";
const chip = (on) =>
  `flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm cursor-pointer ${
    on ? "border-school bg-blue-50" : "border-gray-200 bg-white"
  }`;
const ghost = "rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-ink hover:bg-black/5 disabled:opacity-50";
const btn = "bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50";

const classOf = (name) => name.split(" ").slice(0, -1).join(" ");
const streamOf = (name) => name.split(" ").slice(-1)[0];
const byStream = (a, b) => streamOf(a.name).localeCompare(streamOf(b.name));

// Streams grouped under their class, in order: P4 -> P4 B, P4 D
function groupStreams(streams) {
  const groups = [];
  for (const s of streams) {
    const cls = classOf(s.name) || "Other";
    let g = groups.find((x) => x.cls === cls);
    if (!g) { g = { cls, streams: [] }; groups.push(g); }
    g.streams.push(s);
  }
  groups.forEach((g) => g.streams.sort(byStream));
  return groups;
}

// Subjects grouped under their class, each with that class's streams
function groupSubjects(data) {
  const classes = [...new Set(data.streams.map((s) => classOf(s.name)).filter(Boolean))].sort((a, b) => b.length - a.length);
  const groups = [];
  for (const s of data.subjects) {
    const cls = classes.find((c) => s.name.startsWith(c + " ")) || "Other";
    let g = groups.find((x) => x.cls === cls);
    if (!g) {
      g = {
        cls,
        items: [],
        streams: data.streams.filter((t) => classOf(t.name) === cls).sort(byStream).map((t) => ({ id: t.id, short: streamOf(t.name) })),
      };
      groups.push(g);
    }
    g.items.push({ id: s.id, label: cls === "Other" ? s.name : s.name.slice(cls.length + 1) });
  }
  return groups;
}

// What the picker has chosen, as a list of { subject_id, stream_ids }
function assignmentsOf(data, value) {
  const out = [];
  for (const g of groupSubjects(data)) {
    const streamIds = value.streams[g.cls] ?? g.streams.map((s) => s.id);
    for (const i of g.items) if (value.subjects.includes(i.id)) out.push({ subject_id: i.id, stream_ids: streamIds });
  }
  return out;
}

// The picker's starting value for an existing teacher
function valueFor(data, limits, t) {
  const streams = {};
  for (const g of groupSubjects(data)) {
    const mine = g.items.filter((i) => t.subjects.includes(i.id));
    if (!mine.length) continue;
    const union = new Set();
    for (const i of mine) {
      const rows = limits.filter((r) => r[0] === t.user_id && r[1] === i.id);
      if (rows.length) rows.forEach((r) => union.add(r[2]));
      else g.streams.forEach((s) => union.add(s.id));
    }
    streams[g.cls] = [...union];
  }
  const own = data.streams.find((s) => s.teacher === t.id);
  return { stream_id: own ? String(own.id) : "", subjects: [...t.subjects], streams };
}

const EMPTY_PICK = { stream_id: "", subjects: [], streams: {} };

function Picker({ data, value, onChange, withClass }) {
  const groups = groupSubjects(data);
  const streamGroups = groupStreams(data.streams);
  const chosen = data.streams.find((s) => String(s.id) === String(value.stream_id));
  const chosenClass = chosen ? classOf(chosen.name) : "";
  const selectedFor = (g) => value.streams[g.cls] ?? g.streams.map((s) => s.id);

  const toggleSubject = (id) =>
    onChange({ ...value, subjects: value.subjects.includes(id) ? value.subjects.filter((x) => x !== id) : [...value.subjects, id] });
  const toggleStream = (g, sid) => {
    const cur = selectedFor(g);
    const next = cur.includes(sid) ? cur.filter((x) => x !== sid) : [...cur, sid];
    if (next.length === 0) return; // at least one stream stays ticked
    onChange({ ...value, streams: { ...value.streams, [g.cls]: next } });
  };
  const chooseClass = (e) => {
    const id = e.target.value;
    const s = data.streams.find((x) => String(x.id) === id);
    onChange({ ...value, stream_id: id, streams: s ? { ...value.streams, [classOf(s.name)]: [s.id] } : value.streams });
  };

  return (
    <div className="space-y-3">
      {withClass && (
        <div>
          <p className="text-sm font-semibold text-ink mb-1">Class teacher of</p>
          <select className={`${field} w-full sm:w-72`} value={value.stream_id} onChange={chooseClass}>
            <option value="">Choose the class and stream</option>
            {streamGroups.map((g) => (
              <optgroup key={g.cls} label={`${g.cls} (streams ${g.streams.map((s) => streamOf(s.name)).join(", ")})`}>
                {g.streams.map((s) => {
                  const now = s.teacher ? data.staff.find((x) => x.id === s.teacher)?.name || "another teacher" : "";
                  return <option key={s.id} value={s.id}>{s.name}{now ? ` (now ${now})` : ""}</option>;
                })}
              </optgroup>
            ))}
          </select>
          {streamGroups.length === 0 && <p className="text-xs text-muted mt-1">No streams found. Create streams in Academic first.</p>}
        </div>
      )}

      <div>
        <p className="text-sm font-semibold text-ink mb-1">
          Subjects and streams <span className="font-normal text-muted">({value.subjects.length} subjects ticked)</span>
        </p>
        {groups.length === 0 && <p className="text-sm text-muted">No subjects found yet.</p>}
        {groups.map((g) => {
          const picked = selectedFor(g);
          const count = g.items.filter((i) => value.subjects.includes(i.id)).length;
          return (
            <details key={`${g.cls}-${chosenClass}`} open={g.cls === chosenClass || count > 0} className="mb-2 rounded-xl border border-gray-200 px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium text-ink">
                {g.cls}
                {g.streams.length > 0 && <span className="ml-2 text-xs font-normal text-muted">streams {g.streams.map((s) => s.short).join(", ")}</span>}
                {count > 0 && <span className="ml-2 text-xs text-school">{count} ticked</span>}
              </summary>
              {g.streams.length > 1 && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted">Teaching in:</span>
                  {g.streams.map((s) => (
                    <label key={s.id} className={chip(picked.includes(s.id))}>
                      <input type="checkbox" checked={picked.includes(s.id)} onChange={() => toggleStream(g, s.id)} />
                      {g.cls} {s.short}
                    </label>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 mt-2">
                {g.items.map((i) => (
                  <label key={i.id} className={chip(value.subjects.includes(i.id))}>
                    <input type="checkbox" checked={value.subjects.includes(i.id)} onChange={() => toggleSubject(i.id)} />
                    {i.label}
                  </label>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

// "Subjects: P1 Mathematics (B), P7 English" and "Class teacher of: P1 D"
function TeachingLine({ data, limits, id }) {
  const t = data?.staff.find((s) => s.id === id);
  if (!t) return null;
  const subjects = t.subjects
    .map((sid) => {
      const s = data.subjects.find((x) => x.id === sid);
      if (!s) return null;
      const rows = limits.filter((r) => r[0] === t.user_id && r[1] === sid);
      const letters = rows.map((r) => data.streams.find((x) => x.id === r[2])).filter(Boolean).map((x) => streamOf(x.name)).sort().join(", ");
      return rows.length ? `${s.name} (${letters})` : s.name;
    })
    .filter(Boolean)
    .join(", ");
  const classes = data.streams.filter((s) => s.teacher === id).map((s) => s.name).join(", ");
  return (
    <div className="mt-1 text-xs text-ink">
      <p>Subjects: {subjects || "none yet"}</p>
      {classes && <p>Class teacher of: {classes}</p>}
    </div>
  );
}

const rand = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
const autoLogin = (name) => ({ username: `${String(name || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 10) || "staff"}${rand(4)}`, password: rand(16) });
const EMPTY = { full_name: "", phone_number: "", email: "", role: "", username: "", password: "" };

export default function StaffPage() {
  const [teaching, setTeaching] = useState(null);
  const [limits, setLimits] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [pick, setPick] = useState(EMPTY_PICK);
  const [assigning, setAssigning] = useState(null);
  const [editVal, setEditVal] = useState(EMPTY_PICK);
  const [login, setLogin] = useState({ username: "", password: "" });

  const loadTeaching = async () => {
    const [t, l] = await Promise.all([
      api.get("/marks/staff").catch(() => null),
      api.get("/marks/assignment-streams").catch(() => []),
    ]);
    if (t) setTeaching(t);
    setLimits(l);
    return t;
  };
  useEffect(() => { loadTeaching(); }, []);

  async function loadStaff() {
    setLoading(true);
    try {
      setStaff(await api.get("/staff"));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadStaff(); }, []);

  const active = staff.filter((s) => s.is_active !== false);
  const archived = staff.filter((s) => s.is_active === false);
  const removable = active.filter((s) => !PROTECTED.includes(s.role));

  async function act(fn, okMsg) {
    setError(""); setNotice(""); setBusy(true);
    try {
      await fn();
      if (okMsg) setNotice(okMsg);
    } catch (err) {
      setError(err.message);
    }
    await loadStaff();
    await loadTeaching();
    setBusy(false);
  }
  const archive = (s) => {
    if (!window.confirm(`Remove ${s.full_name} from the staff list? You can restore them from Archived staff.`)) return;
    act(() => api.post(`/staff/${s.id}/archive`), `${s.full_name} moved to Archived staff.`);
  };
  const restore = (s) => act(() => api.post(`/staff/${s.id}/restore`), `${s.full_name} restored.`);
  const deleteForever = (s) => {
    if (!window.confirm(`Delete ${s.full_name} forever? Their login and subject assignments are removed. This cannot be undone.`)) return;
    act(() => api.post(`/staff/${s.id}/delete`), `${s.full_name} deleted.`);
  };
  const clearAll = () => {
    if (!window.confirm(`Move ${removable.length} staff member(s) to Archived staff? Admin and head teacher accounts stay. You can restore anyone later.`)) return;
    act(async () => { for (const s of removable) await api.post(`/staff/${s.id}/archive`); }, `${removable.length} staff moved to Archived staff.`);
  };
  const restoreAll = () => act(async () => { for (const s of archived) await api.post(`/staff/${s.id}/restore`); }, "All archived staff restored.");

  // ---- Add staff ----
  const stream = teaching?.streams.find((s) => String(s.id) === String(pick.stream_id));

  async function handleSubmit(e) {
    e.preventDefault();
    setError(""); setNotice("");
    const name = form.full_name.trim();
    if (form.role === "class_teacher" && !pick.stream_id) return setError("Choose the class and stream this teacher is class teacher of.");
    if (stream?.teacher) {
      const current = teaching.staff.find((x) => x.id === stream.teacher)?.name || "another teacher";
      if (!window.confirm(`${stream.name} already has ${current} as class teacher. Replace them with ${name}?`)) return;
    }

    setBusy(true);
    let created = null;
    let step = "adding the staff member";
    const wanted = teaching ? assignmentsOf(teaching, pick) : [];
    try {
      created = await api.post("/staff", {
        full_name: name,
        phone_number: form.phone_number || undefined,
        email: form.email || undefined,
        role: form.role,
      });
      step = "creating the login";
      for (let i = 0; i < 3; i++) {
        try { await api.post("/marks/login", { staff_id: created.id, ...autoLogin(form.full_name) }); break; }
        catch (e) { if (i === 2) throw e; }
      }
      if (form.role === "class_teacher") {
        step = "setting the class teacher";
        await api.patch(`/academic/streams/${pick.stream_id}`, { class_teacher_id: created.id });
      }
      if (wanted.length) {
        step = "assigning the subjects";
        const fresh = await api.get("/marks/staff");
        const me = fresh.staff.find((s) => s.id === created.id);
        if (!me?.user_id) throw new Error("the new login was not found");
        for (const w of wanted) {
          await api.post("/marks/assign-streams", { user_id: me.user_id, subject_id: w.subject_id, stream_ids: w.stream_ids });
        }
      }
      setNotice(
        form.role === "class_teacher"
          ? `${name} added as class teacher of ${stream.name} with ${wanted.length} subject(s).`
          : `${name} added as a teacher with ${wanted.length} subject(s).`
      );
      setForm(EMPTY);
      setPick(EMPTY_PICK);
    } catch (err) {
      setError(
        created
          ? `${name} was added, but ${step} failed: ${err.message}. Do not add them again. Use Assign on their row to finish.`
          : err.message
      );
    }
    await loadStaff();
    await loadTeaching();
    setBusy(false);
  }

  // ---- Change assignments of someone already added ----
  function openAssign(s) {
    const t = teaching?.staff.find((x) => x.id === s.id);
    if (!t) return setError("Teaching information is still loading. Try again in a moment.");
    setError(""); setNotice("");
    setAssigning({ id: s.id, role: s.role, name: s.full_name });
    setEditVal(valueFor(teaching, limits, t));
    setLogin({ username: "", password: "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const editing = assigning ? teaching?.staff.find((x) => x.id === assigning.id) : null;

  const createLogin = () =>
    act(() => api.post("/marks/login", { staff_id: assigning.id, username: login.username.trim(), password: login.password }), "Login created. You can now choose subjects.");

  async function saveEdit() {
    const t = editing;
    const next = editVal.stream_id ? teaching.streams.find((s) => String(s.id) === String(editVal.stream_id)) : null;
    if (assigning.role === "class_teacher" && next?.teacher && next.teacher !== t.id) {
      const current = teaching.staff.find((x) => x.id === next.teacher)?.name || "another teacher";
      if (!window.confirm(`${next.name} already has ${current} as class teacher. Replace them with ${assigning.name}?`)) return;
    }
    await act(async () => {
      const wanted = assignmentsOf(teaching, editVal);
      const wantedIds = new Set(wanted.map((w) => w.subject_id));
      for (const sid of t.subjects) {
        if (!wantedIds.has(sid)) await api.post("/marks/assign", { user_id: t.user_id, subject_id: sid }); // toggles it off
      }
      for (const w of wanted) {
        await api.post("/marks/assign-streams", { user_id: t.user_id, subject_id: w.subject_id, stream_ids: w.stream_ids });
      }
      if (assigning.role === "class_teacher") {
        const was = teaching.streams.find((s) => s.teacher === t.id);
        if (was && (!next || was.id !== next.id)) await api.patch(`/academic/streams/${was.id}`, { class_teacher_id: null });
        if (next && (!was || was.id !== next.id)) await api.patch(`/academic/streams/${next.id}`, { class_teacher_id: t.id });
      }
    }, `Saved the assignments for ${assigning.name}.`);
    setAssigning(null);
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold text-ink">Staff</h1>
        {removable.length > 0 && (
          <button type="button" className={ghost} disabled={busy} onClick={clearAll}>Clear list ({removable.length})</button>
        )}
      </div>

      {error && <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>}
      {notice && <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{notice}</div>}

      <div className="bg-surface rounded-2xl shadow-card p-5 mb-6">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input className={field} placeholder="Full Name" value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
            <select className={field} value={form.role} required
              onChange={(e) => { setForm({ ...form, role: e.target.value }); setPick({ ...pick, stream_id: "" }); }}>
              <option value="">Role</option>
              {ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <input className={field} placeholder="Phone number" value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
          </div>

          {form.role && teaching && (
            <Picker data={teaching} value={pick} onChange={setPick} withClass={form.role === "class_teacher"} />
          )}

          <button type="submit" disabled={busy} className={btn}>{busy ? "Saving..." : "Add Staff"}</button>
        </form>

        {assigning && (
          <div className="mt-5 pt-4 border-t border-gray-100">
            <p className="font-semibold text-ink text-sm mb-3">Assign classes, streams and subjects: {assigning.name}</p>
            {!editing ? (
              <p className="text-sm text-muted">Loading...</p>
            ) : !editing.user_id ? (
              <div className="rounded-lg bg-gray-50 p-3 text-sm">
                <p className="mb-2 text-muted">{assigning.name} has no login yet. Create one (password of 8 or more characters), then choose the subjects.</p>
                <div className="flex flex-wrap gap-2">
                  <input className={field} placeholder="Username" value={login.username} autoComplete="off"
                    onChange={(e) => setLogin({ ...login, username: e.target.value })} />
                  <input className={field} placeholder="Password" type="password" value={login.password} autoComplete="new-password"
                    onChange={(e) => setLogin({ ...login, password: e.target.value })} />
                  <button type="button" className={btn} disabled={busy} onClick={createLogin}>Create login</button>
                </div>
              </div>
            ) : (
              <Picker data={teaching} value={editVal} onChange={setEditVal} withClass={assigning.role === "class_teacher"} />
            )}
            <div className="mt-3 flex gap-2">
              {editing?.user_id && <button type="button" className={btn} disabled={busy} onClick={saveEdit}>Save</button>}
              <button type="button" className={ghost} onClick={() => setAssigning(null)}>Cancel</button>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-muted text-sm">Loading...</p>
      ) : (
        <div className="bg-surface rounded-2xl shadow-card divide-y divide-gray-100">
          {active.map((s) => (
            <div key={s.id} className="px-4 py-3 flex justify-between gap-3 text-sm">
              <div>
                <p className="text-ink font-medium">{s.full_name}</p>
                <p className="text-muted text-xs">{s.phone_number || "—"}</p>
                <TeachingLine data={teaching} limits={limits} id={s.id} />
              </div>
              <div className="text-right shrink-0">
                <span className="text-muted capitalize block">{s.role.replace("_", " ")}</span>
                <div className="mt-1 flex justify-end gap-3">
                  {TEACHING_ROLES.includes(s.role) && (
                    <button type="button" onClick={() => openAssign(s)} className="text-xs text-school font-medium">Assign</button>
                  )}
                  {!PROTECTED.includes(s.role) && (
                    <button type="button" disabled={busy} onClick={() => archive(s)} className="text-xs text-red-700 font-medium disabled:opacity-50">Remove</button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {active.length === 0 && <p className="px-4 py-3 text-sm text-muted">No staff yet.</p>}
        </div>
      )}

      <details className="bg-surface rounded-2xl shadow-card p-4 mt-6 text-sm">
        <summary className="font-semibold cursor-pointer">Archived staff ({archived.length})</summary>
        {archived.length === 0 ? (
          <p className="text-muted mt-2">Nobody is archived. People you remove from the list appear here, and you can restore them.</p>
        ) : (
          <>
            <div className="mt-2 flex justify-end">
              <button type="button" className={ghost} disabled={busy} onClick={restoreAll}>Restore all</button>
            </div>
            {archived.map((s) => (
              <div key={s.id} className="flex items-center gap-3 py-2 border-t border-gray-100">
                <div className="flex-1">
                  <p className="text-ink font-medium">{s.full_name}</p>
                  <p className="text-muted text-xs capitalize">{s.role.replace("_", " ")}</p>
                </div>
                <button type="button" className={ghost} disabled={busy} onClick={() => restore(s)}>Restore</button>
                <button type="button" disabled={busy} onClick={() => deleteForever(s)} className="text-xs text-red-700 font-medium disabled:opacity-50">Delete forever</button>
              </div>
            ))}
          </>
        )}
      </details>
    </div>
  );
}
