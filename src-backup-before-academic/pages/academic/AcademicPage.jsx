import { useEffect, useState } from "react";
import { api } from "../../api/client";

function Card({ title, children }) {
  return (
    <div className="bg-surface rounded-2xl shadow-card p-5 mb-6">
      <h2 className="text-sm font-semibold text-ink mb-3">{title}</h2>
      {children}
    </div>
  );
}

export default function AcademicPage() {
  const [years, setYears] = useState([]);
  const [terms, setTerms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [streams, setStreams] = useState([]);
  const [error, setError] = useState("");

  const [yearForm, setYearForm] = useState({ year: "", is_current: false });
  const [termForm, setTermForm] = useState({ academic_year_id: "", name: "", is_current: false });
  const [classForm, setClassForm] = useState({ name: "", level_order: "" });
  const [streamForm, setStreamForm] = useState({ school_class_id: "", name: "" });

  async function loadAll() {
    setError("");
    try {
      const [y, t, c, s] = await Promise.all([
        api.get("/academic/years"),
        api.get("/academic/terms"),
        api.get("/academic/classes"),
        api.get("/academic/streams"),
      ]);
      setYears(y);
      setTerms(t);
      setClasses(c);
      setStreams(s);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function submitYear(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/academic/years", { year: Number(yearForm.year), is_current: yearForm.is_current });
      setYearForm({ year: "", is_current: false });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitTerm(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/academic/terms", {
        academic_year_id: Number(termForm.academic_year_id),
        name: termForm.name,
        is_current: termForm.is_current,
      });
      setTermForm({ academic_year_id: "", name: "", is_current: false });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitClass(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/academic/classes", {
        name: classForm.name,
        level_order: Number(classForm.level_order),
      });
      setClassForm({ name: "", level_order: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitStream(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/academic/streams", {
        school_class_id: Number(streamForm.school_class_id),
        name: streamForm.name,
      });
      setStreamForm({ school_class_id: "", name: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Academic Setup</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">
          {error}
        </div>
      )}

      <Card title="Academic Years">
        <form onSubmit={submitYear} className="flex flex-wrap gap-2 mb-4">
          <input
            type="number"
            placeholder="Year e.g. 2026"
            value={yearForm.year}
            onChange={(e) => setYearForm({ ...yearForm, year: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm flex-1"
            required
          />
          <label className="flex items-center gap-1 text-sm text-muted">
            <input
              type="checkbox"
              checked={yearForm.is_current}
              onChange={(e) => setYearForm({ ...yearForm, is_current: e.target.checked })}
            />
            Current
          </label>
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {years.map((y) => (
            <div key={y.id} className="flex justify-between px-2 py-1">
              <span>{y.year}</span>
              {y.is_current && <span className="text-school text-xs font-medium">Current</span>}
            </div>
          ))}
          {years.length === 0 && <p className="text-muted text-sm">No academic years yet.</p>}
        </div>
      </Card>

      <Card title="Terms">
        <form onSubmit={submitTerm} className="flex flex-wrap gap-2 mb-4">
          <select
            value={termForm.academic_year_id}
            onChange={(e) => setTermForm({ ...termForm, academic_year_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Year</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>{y.year}</option>
            ))}
          </select>
          <input
            placeholder="Term name e.g. Term 1"
            value={termForm.name}
            onChange={(e) => setTermForm({ ...termForm, name: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm flex-1"
            required
          />
          <label className="flex items-center gap-1 text-sm text-muted">
            <input
              type="checkbox"
              checked={termForm.is_current}
              onChange={(e) => setTermForm({ ...termForm, is_current: e.target.checked })}
            />
            Current
          </label>
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {terms.map((t) => (
            <div key={t.id} className="flex justify-between px-2 py-1">
              <span>{t.name}</span>
              {t.is_current && <span className="text-school text-xs font-medium">Current</span>}
            </div>
          ))}
          {terms.length === 0 && <p className="text-muted text-sm">No terms yet.</p>}
        </div>
      </Card>

      <Card title="Classes">
        <form onSubmit={submitClass} className="flex flex-wrap gap-2 mb-4">
          <input
            placeholder="Class name e.g. P4"
            value={classForm.name}
            onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm flex-1"
            required
          />
          <input
            type="number"
            placeholder="Level order"
            value={classForm.level_order}
            onChange={(e) => setClassForm({ ...classForm, level_order: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm w-32"
            required
          />
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {classes.map((c) => (
            <div key={c.id} className="px-2 py-1">{c.name}</div>
          ))}
          {classes.length === 0 && <p className="text-muted text-sm">No classes yet.</p>}
        </div>
      </Card>

      <Card title="Streams">
        <form onSubmit={submitStream} className="flex flex-wrap gap-2 mb-4">
          <select
            value={streamForm.school_class_id}
            onChange={(e) => setStreamForm({ ...streamForm, school_class_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input
            placeholder="Stream name e.g. A"
            value={streamForm.name}
            onChange={(e) => setStreamForm({ ...streamForm, name: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm flex-1"
            required
          />
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {streams.map((s) => {
            const cls = classes.find((c) => c.id === s.school_class_id);
            return (
              <div key={s.id} className="px-2 py-1">
                {cls ? cls.name : s.school_class_id} - {s.name}
              </div>
            );
          })}
          {streams.length === 0 && <p className="text-muted text-sm">No streams yet.</p>}
        </div>
      </Card>
    </div>
  );
}
