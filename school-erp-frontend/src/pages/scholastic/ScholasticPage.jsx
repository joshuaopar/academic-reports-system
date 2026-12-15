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

export default function ScholasticPage() {
  const [classes, setClasses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [students, setStudents] = useState([]);
  const [items, setItems] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [itemForm, setItemForm] = useState({
    school_class_id: "",
    term_id: "",
    name: "",
    quantity: "1",
  });
  const [selectedItemId, setSelectedItemId] = useState("");

  async function loadAll() {
    setError("");
    try {
      const [c, t, s, it] = await Promise.all([
        api.get("/academic/classes"),
        api.get("/academic/terms"),
        api.get("/students"),
        api.get("/scholastic/items"),
      ]);
      setClasses(c);
      setTerms(t);
      setStudents(s);
      setItems(it);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadStatuses(itemId) {
    if (!itemId) {
      setStatuses([]);
      return;
    }
    try {
      const data = await api.get(`/scholastic/statuses?requirement_item_id=${itemId}`);
      setStatuses(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    loadStatuses(selectedItemId);
  }, [selectedItemId]);

  function classNameFor(id) {
    return classes.find((c) => c.id === id)?.name || id;
  }
  function termNameFor(id) {
    return terms.find((t) => t.id === id)?.name || id;
  }
  function studentNameFor(id) {
    return students.find((s) => s.id === id)?.full_name || `Student #${id}`;
  }

  async function submitItem(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/scholastic/items", {
        school_class_id: Number(itemForm.school_class_id),
        term_id: Number(itemForm.term_id),
        name: itemForm.name,
        quantity: Number(itemForm.quantity),
      });
      setItemForm({ school_class_id: "", term_id: "", name: "", quantity: "1" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function syncItem() {
    if (!selectedItemId) return;
    setError("");
    setMessage("");
    try {
      const created = await api.post("/scholastic/sync", {
        requirement_item_id: Number(selectedItemId),
      });
      setMessage(`Synced ${created.length} student(s) for this requirement.`);
      loadStatuses(selectedItemId);
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleFulfilled(statusId, current) {
    setError("");
    try {
      await api.patch(`/scholastic/statuses/${statusId}`, { is_fulfilled: !current });
      loadStatuses(selectedItemId);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Requirements</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      <Card title="Requirement Items">
        <form onSubmit={submitItem} className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <select
            value={itemForm.school_class_id}
            onChange={(e) => setItemForm({ ...itemForm, school_class_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={itemForm.term_id}
            onChange={(e) => setItemForm({ ...itemForm, term_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <input
            placeholder="Item name e.g. Exercise books"
            value={itemForm.name}
            onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <input
            type="number"
            placeholder="Quantity"
            value={itemForm.quantity}
            onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <button className="col-span-2 bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add Requirement
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {items.map((it) => (
            <div key={it.id} className="flex justify-between px-2 py-1">
              <span>{it.name} (x{it.quantity})</span>
              <span className="text-muted">{classNameFor(it.school_class_id)} · {termNameFor(it.term_id)}</span>
            </div>
          ))}
          {items.length === 0 && <p className="text-muted text-sm">No requirement items yet.</p>}
        </div>
      </Card>

      <Card title="Track Fulfillment">
        <div className="flex flex-wrap gap-2 mb-4">
          <select
            value={selectedItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm flex-1"
          >
            <option value="">Select a requirement item</option>
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.name} — {classNameFor(it.school_class_id)} ({termNameFor(it.term_id)})
              </option>
            ))}
          </select>
          <button
            onClick={syncItem}
            disabled={!selectedItemId}
            className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Sync Students
          </button>
        </div>

        <div className="space-y-1 text-sm">
          {statuses.map((st) => (
            <div key={st.id} className="flex justify-between items-center px-2 py-1">
              <span>{studentNameFor(st.student_id)}</span>
              <button
                onClick={() => toggleFulfilled(st.id, st.is_fulfilled)}
                className={`text-xs font-medium px-2 py-1 rounded-full ${
                  st.is_fulfilled
                    ? "bg-green-50 text-green-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {st.is_fulfilled ? "Fulfilled" : "Pending"}
              </button>
            </div>
          ))}
          {selectedItemId && statuses.length === 0 && (
            <p className="text-muted text-sm">No students synced for this item yet — click "Sync Students".</p>
          )}
        </div>
      </Card>
    </div>
  );
}
