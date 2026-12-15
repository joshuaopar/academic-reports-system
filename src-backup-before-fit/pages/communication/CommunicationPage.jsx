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

export default function CommunicationPage() {
  const [guardians, setGuardians] = useState([]);
  const [classes, setClasses] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [guardianForm, setGuardianForm] = useState({ guardian_id: "", message: "" });
  const [classForm, setClassForm] = useState({ school_class_id: "", message: "" });

  async function loadAll() {
    setError("");
    try {
      const [g, c, n] = await Promise.all([
        api.get("/students/guardians"),
        api.get("/academic/classes"),
        api.get("/communication"),
      ]);
      setGuardians(g);
      setClasses(c);
      setNotifications(n);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function guardianNameFor(id) {
    return guardians.find((g) => g.id === id)?.full_name || `Guardian #${id}`;
  }

  async function submitToGuardian(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/communication/send", {
        guardian_id: Number(guardianForm.guardian_id),
        message: guardianForm.message,
      });
      setMessage("Message sent.");
      setGuardianForm({ guardian_id: "", message: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitToClass(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const sent = await api.post("/communication/send-to-class", {
        school_class_id: Number(classForm.school_class_id),
        message: classForm.message,
      });
      setMessage(`Sent to ${sent.length} guardian(s).`);
      setClassForm({ school_class_id: "", message: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Communication</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      <Card title="Message a Guardian">
        <form onSubmit={submitToGuardian} className="space-y-2">
          <select
            value={guardianForm.guardian_id}
            onChange={(e) => setGuardianForm({ ...guardianForm, guardian_id: e.target.value })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Guardian</option>
            {guardians.map((g) => (
              <option key={g.id} value={g.id}>{g.full_name} ({g.phone_number})</option>
            ))}
          </select>
          <textarea
            placeholder="Message"
            value={guardianForm.message}
            onChange={(e) => setGuardianForm({ ...guardianForm, message: e.target.value })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            rows={2}
            required
          />
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Send
          </button>
        </form>
      </Card>

      <Card title="Message a Whole Class">
        <form onSubmit={submitToClass} className="space-y-2">
          <select
            value={classForm.school_class_id}
            onChange={(e) => setClassForm({ ...classForm, school_class_id: e.target.value })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <textarea
            placeholder="Message"
            value={classForm.message}
            onChange={(e) => setClassForm({ ...classForm, message: e.target.value })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            rows={2}
            required
          />
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Send to Class
          </button>
        </form>
      </Card>

      <Card title="Notification History">
        <div className="space-y-2 text-sm">
          {notifications.map((n) => (
            <div key={n.id} className="border-b border-gray-100 pb-2 last:border-0">
              <div className="flex justify-between">
                <span className="font-medium text-ink">{guardianNameFor(n.guardian_id)}</span>
                <span className={n.status === "sent" ? "text-green-600 text-xs" : "text-red-600 text-xs"}>
                  {n.status} · {n.channel}
                </span>
              </div>
              <p className="text-muted">{n.message}</p>
            </div>
          ))}
          {notifications.length === 0 && (
            <p className="text-muted text-sm">No notifications sent yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
