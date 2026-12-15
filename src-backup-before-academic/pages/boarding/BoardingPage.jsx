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

function ChevronIcon({ open }) {
  return (
    <svg
      className={`w-4 h-4 text-muted transition-transform ${open ? "rotate-90" : ""}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

export default function BoardingPage() {
  const [dormitories, setDormitories] = useState([]);
  const [students, setStudents] = useState([]);
  const [terms, setTerms] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [openDorms, setOpenDorms] = useState({});

  const [dormForm, setDormForm] = useState({ name: "", capacity: "" });
  const [allocForm, setAllocForm] = useState({
    student_id: "",
    dormitory_id: "",
    term_id: "",
    bed_number: "",
  });

  async function loadAll() {
    setError("");
    try {
      const [d, s, t, a] = await Promise.all([
        api.get("/boarding/dormitories"),
        api.get("/students"),
        api.get("/academic/terms"),
        api.get("/boarding/allocations"),
      ]);
      setDormitories(d);
      setStudents(s);
      setTerms(t);
      setAllocations(a);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function dormNameFor(id) {
    return dormitories.find((d) => d.id === id)?.name || `Dorm #${id}`;
  }
  function studentNameFor(id) {
    return students.find((s) => s.id === id)?.full_name || `Student #${id}`;
  }
  function termNameFor(id) {
    return terms.find((t) => t.id === id)?.name || id;
  }

  function toggleDorm(dormId) {
    setOpenDorms((prev) => ({ ...prev, [dormId]: !prev[dormId] }));
  }

  async function submitDorm(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/boarding/dormitories", {
        name: dormForm.name,
        capacity: Number(dormForm.capacity),
      });
      setDormForm({ name: "", capacity: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitAllocation(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/boarding/allocations", {
        student_id: Number(allocForm.student_id),
        dormitory_id: Number(allocForm.dormitory_id),
        term_id: Number(allocForm.term_id),
        bed_number: allocForm.bed_number || undefined,
      });
      setMessage("Student allocated.");
      setOpenDorms((prev) => ({ ...prev, [Number(allocForm.dormitory_id)]: true }));
      setAllocForm({ student_id: "", dormitory_id: "", term_id: "", bed_number: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const allocationsByDorm = dormitories.map((dorm) => ({
    dorm,
    allocations: allocations.filter((a) => a.dormitory_id === dorm.id),
  }));

  const knownDormIds = new Set(dormitories.map((d) => d.id));
  const orphanAllocations = allocations.filter((a) => !knownDormIds.has(a.dormitory_id));

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Boarding</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">
          {error}
          {error.toLowerCase().includes("not marked as a boarder") && (
            <span className="block mt-1 text-xs">
              Update the student's boarding status to "boarder" first (Students module).
            </span>
          )}
        </div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      <Card title="Dormitories">
        <form onSubmit={submitDorm} className="flex flex-wrap gap-2 mb-4">
          <input
            placeholder="Dormitory name"
            value={dormForm.name}
            onChange={(e) => setDormForm({ ...dormForm, name: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm flex-1"
            required
          />
          <input
            type="number"
            placeholder="Capacity"
            value={dormForm.capacity}
            onChange={(e) => setDormForm({ ...dormForm, capacity: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm w-28"
            required
          />
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {dormitories.map((d) => {
            const count = allocations.filter((a) => a.dormitory_id === d.id).length;
            return (
              <div key={d.id} className="flex justify-between px-2 py-1">
                <span>{d.name}</span>
                <span className="text-muted">{count}/{d.capacity} occupied</span>
              </div>
            );
          })}
          {dormitories.length === 0 && <p className="text-muted text-sm">No dormitories yet.</p>}
        </div>
      </Card>

      <Card title="Allocate a Student">
        <form onSubmit={submitAllocation} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={allocForm.student_id}
            onChange={(e) => setAllocForm({ ...allocForm, student_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} {s.boarding_status !== "boarder" ? "(day)" : ""}
              </option>
            ))}
          </select>
          <select
            value={allocForm.dormitory_id}
            onChange={(e) => setAllocForm({ ...allocForm, dormitory_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Dormitory</option>
            {dormitories.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <select
            value={allocForm.term_id}
            onChange={(e) => setAllocForm({ ...allocForm, term_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <input
            placeholder="Bed number (optional)"
            value={allocForm.bed_number}
            onChange={(e) => setAllocForm({ ...allocForm, bed_number: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <button className="col-span-2 bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Allocate
          </button>
        </form>
      </Card>

      <div>
        <h2 className="text-sm font-semibold text-ink mb-2 px-1">Current Location</h2>
        <div className="space-y-2">
          {allocationsByDorm.map(({ dorm, allocations: dormAllocations }) => {
            const isOpen = !!openDorms[dorm.id];
            return (
              <div key={dorm.id} className="bg-surface rounded-2xl shadow-card overflow-hidden">
                <button
                  onClick={() => toggleDorm(dorm.id)}
                  className="w-full flex flex-wrap gap-y-2 items-center justify-between px-4 py-3 text-left hover:bg-canvas/50 transition"
                >
                  <div className="flex items-center gap-2">
                    <ChevronIcon open={isOpen} />
                    <span className="font-display text-sm font-semibold text-ink">{dorm.name}</span>
                  </div>
                  <span className="text-muted text-xs">
                    {dormAllocations.length}/{dorm.capacity} occupied
                  </span>
                </button>
                {isOpen && (
                  <div className="divide-y divide-gray-100 border-t border-gray-100">
                    {dormAllocations.map((a) => (
                      <div key={a.id} className="px-4 py-3 pl-11 flex justify-between text-sm">
                        <span className="text-ink font-medium">{studentNameFor(a.student_id)}</span>
                        <span className="text-muted">
                          {a.bed_number ? `Bed ${a.bed_number} · ` : ""}{termNameFor(a.term_id)}
                        </span>
                      </div>
                    ))}
                    {dormAllocations.length === 0 && (
                      <p className="px-4 py-3 pl-11 text-sm text-muted">No students allocated here yet.</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {orphanAllocations.length > 0 && (
            <div className="bg-surface rounded-2xl shadow-card overflow-hidden">
              <button
                onClick={() => toggleDorm("orphan")}
                className="w-full flex flex-wrap gap-y-2 items-center justify-between px-4 py-3 text-left hover:bg-canvas/50 transition"
              >
                <div className="flex items-center gap-2">
                  <ChevronIcon open={!!openDorms["orphan"]} />
                  <span className="font-display text-sm font-semibold text-ink">Unknown Dormitory</span>
                </div>
                <span className="text-muted text-xs">{orphanAllocations.length}</span>
              </button>
              {openDorms["orphan"] && (
                <div className="divide-y divide-gray-100 border-t border-gray-100">
                  {orphanAllocations.map((a) => (
                    <div key={a.id} className="px-4 py-3 pl-11 flex justify-between text-sm">
                      <span className="text-ink font-medium">{studentNameFor(a.student_id)}</span>
                      <span className="text-muted">{termNameFor(a.term_id)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {dormitories.length === 0 && orphanAllocations.length === 0 && (
            <p className="text-muted text-sm">No dormitories yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
