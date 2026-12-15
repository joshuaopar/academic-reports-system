import { useEffect, useState } from "react";
import { api } from "../../api/client";

const DEFAULT_SUBJECTS = "English\nMathematics\nScience\nSocial Studies";

export default function AcademicCurriculum() {
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selected, setSelected] = useState({});
  const [text, setText] = useState(DEFAULT_SUBJECTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [c, s] = await Promise.all([api.get("/academic/classes"), api.get("/academics/subjects")]);
      setClasses([...c].sort((a, b) => (a.level_order || 0) - (b.level_order || 0)));
      setSubjects(s);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function toggle(id) {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function selectAll() {
    const all = {};
    classes.forEach((c) => (all[c.id] = true));
    setSelected(all);
  }

  async function apply(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    const names = text.split("\n").map((x) => x.trim()).filter(Boolean);
    const targets = classes.filter((c) => selected[c.id]);
    if (names.length === 0 || targets.length === 0) {
      setError("Choose at least one class and enter at least one subject.");
      return;
    }
    setSaving(true);
    let added = 0;
    let skipped = 0;
    try {
      for (const cls of targets) {
        const existing = subjects
          .filter((s) => s.school_class_id === cls.id)
          .map((s) => s.name.toLowerCase());
        for (const name of names) {
          if (existing.includes(name.toLowerCase())) {
            skipped += 1;
            continue;
          }
          await api.post("/academics/subjects", { name, school_class_id: cls.id });
          added += 1;
        }
      }
      setMessage(`Added ${added} subject${added !== 1 ? "s" : ""}. Skipped ${skipped} that already existed.`);
      setSelected({});
      await load();
    } catch (err) {
      setError(err.message + (added ? ` (${added} were added before the error.)` : ""));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-1">Curriculum</h1>
      <p className="text-muted text-sm mb-4">
        Uganda's primary curriculum runs as P1 to P3 (thematic), P4 (transition) and P5 to P7 (subject-based).
        Check{" "}
        <a href="https://ncdc.go.ug" target="_blank" rel="noreferrer" className="text-school font-medium">
          ncdc.go.ug
        </a>{" "}
        for updates, then adjust the subjects below.
      </p>

      {error && <div className="mb-4 rounded-xl bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>}
      {message && <div className="mb-4 rounded-xl bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>}

      <form onSubmit={apply} className="bg-surface rounded-3xl shadow-card p-4 sm:p-5 mb-4 space-y-3">
        <h2 className="text-sm font-semibold text-ink">Add subjects to classes</h2>
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted">Classes</p>
            <button type="button" onClick={selectAll} className="text-sm text-school font-medium">
              Select all
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => (
              <label
                key={c.id}
                className={`cursor-pointer rounded-xl px-3 py-2 text-sm border transition ${
                  selected[c.id] ? "bg-school text-white border-school" : "bg-white border-gray-200 text-ink"
                }`}
              >
                <input type="checkbox" className="hidden" checked={!!selected[c.id]} onChange={() => toggle(c.id)} />
                {c.name}
              </label>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm text-muted mb-1">Subjects (one per line)</p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto bg-school hover:bg-school-dark text-white rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {saving ? "Adding..." : "Add to selected classes"}
        </button>
      </form>

      {loading ? (
        <p className="text-muted text-sm">Loading...</p>
      ) : (
        <div className="space-y-2">
          {classes.map((c) => {
            const list = subjects.filter((s) => s.school_class_id === c.id);
            return (
              <div key={c.id} className="bg-surface rounded-3xl shadow-card p-4">
                <p className="text-sm font-semibold text-ink mb-2">{c.name}</p>
                {list.length === 0 ? (
                  <p className="text-muted text-sm">No subjects yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {list.map((s) => (
                      <span key={s.id} className="rounded-full bg-school/10 text-school text-xs font-medium px-3 py-1">
                        {s.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
