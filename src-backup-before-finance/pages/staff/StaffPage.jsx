import { useEffect, useState } from "react";
import { api } from "../../api/client";

const ROLES = [
  "admin",
  "head_teacher",
  "class_teacher",
  "teacher",
  "bursar",
  "matron",
  "librarian",
];

export default function StaffPage() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    full_name: "",
    phone_number: "",
    email: "",
    role: "",
  });

  async function loadStaff() {
    setLoading(true);
    setError("");
    try {
      const data = await api.get("/staff");
      setStaff(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStaff();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/staff", {
        full_name: form.full_name,
        phone_number: form.phone_number || undefined,
        email: form.email || undefined,
        role: form.role,
      });
      setForm({ full_name: "", phone_number: "", email: "", role: "" });
      loadStaff();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Staff</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-surface rounded-2xl shadow-card p-5 mb-6 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            placeholder="Full Name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Role</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>{r.replace("_", " ")}</option>
            ))}
          </select>
          <input
            placeholder="Phone number"
            value={form.phone_number}
            onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium"
        >
          Add Staff
        </button>
      </form>

      {loading ? (
        <p className="text-muted text-sm">Loading...</p>
      ) : (
        <div className="bg-surface rounded-2xl shadow-card divide-y divide-gray-100">
          {staff.map((s) => (
            <div key={s.id} className="px-4 py-3 flex justify-between text-sm">
              <div>
                <p className="text-ink font-medium">{s.full_name}</p>
                <p className="text-muted text-xs">{s.phone_number || "—"} {s.email ? `· ${s.email}` : ""}</p>
              </div>
              <span className="text-muted capitalize">{s.role.replace("_", " ")}</span>
            </div>
          ))}
          {staff.length === 0 && (
            <p className="px-4 py-3 text-sm text-muted">No staff yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
