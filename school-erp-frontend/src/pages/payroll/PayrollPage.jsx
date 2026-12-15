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

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function PayrollPage() {
  const [staff, setStaff] = useState([]);
  const [salaryStructures, setSalaryStructures] = useState([]);
  const [payrollRecords, setPayrollRecords] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [salaryForm, setSalaryForm] = useState({
    staff_id: "",
    basic_salary: "",
    allowances: "0",
    nssf_rate_percent: "5",
  });
  const [genForm, setGenForm] = useState({
    month: String(new Date().getMonth() + 1),
    year: String(new Date().getFullYear()),
  });

  async function loadAll() {
    setError("");
    try {
      const [s, ss, pr] = await Promise.all([
        api.get("/staff"),
        api.get("/payroll/salary-structures"),
        api.get("/payroll"),
      ]);
      setStaff(s);
      setSalaryStructures(ss);
      setPayrollRecords(pr);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function staffNameFor(id) {
    return staff.find((s) => s.id === id)?.full_name || `Staff #${id}`;
  }

  async function submitSalaryStructure(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/payroll/salary-structures", {
        staff_id: Number(salaryForm.staff_id),
        basic_salary: Number(salaryForm.basic_salary),
        allowances: Number(salaryForm.allowances),
        nssf_rate_percent: Number(salaryForm.nssf_rate_percent),
      });
      setSalaryForm({ staff_id: "", basic_salary: "", allowances: "0", nssf_rate_percent: "5" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitGenerate(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const created = await api.post("/payroll/generate", {
        month: Number(genForm.month),
        year: Number(genForm.year),
      });
      setMessage(`Generated ${created.length} payroll record(s).`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function markPaid(id) {
    setError("");
    setMessage("");
    try {
      await api.post(`/payroll/${id}/mark-paid`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Payroll</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      <Card title="Salary Structures">
        <form onSubmit={submitSalaryStructure} className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <select
            value={salaryForm.staff_id}
            onChange={(e) => setSalaryForm({ ...salaryForm, staff_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Staff member</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Basic salary (UGX)"
            value={salaryForm.basic_salary}
            onChange={(e) => setSalaryForm({ ...salaryForm, basic_salary: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <input
            type="number"
            placeholder="Allowances (UGX)"
            value={salaryForm.allowances}
            onChange={(e) => setSalaryForm({ ...salaryForm, allowances: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="NSSF rate %"
            value={salaryForm.nssf_rate_percent}
            onChange={(e) => setSalaryForm({ ...salaryForm, nssf_rate_percent: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <button className="col-span-2 bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add Salary Structure
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {salaryStructures.map((s) => (
            <div key={s.id} className="flex justify-between px-2 py-1">
              <span>{staffNameFor(s.staff_id)}</span>
              <span className="text-muted">
                Basic: {s.basic_salary} · Allowances: {s.allowances} · NSSF: {s.nssf_rate_percent}%
              </span>
            </div>
          ))}
          {salaryStructures.length === 0 && (
            <p className="text-muted text-sm">No salary structures yet.</p>
          )}
        </div>
      </Card>

      <Card title="Generate Payroll">
        <form onSubmit={submitGenerate} className="flex flex-wrap gap-2">
          <select
            value={genForm.month}
            onChange={(e) => setGenForm({ ...genForm, month: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>{m}</option>
            ))}
          </select>
          <input
            type="number"
            value={genForm.year}
            onChange={(e) => setGenForm({ ...genForm, year: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm w-28"
          />
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Generate
          </button>
        </form>
      </Card>

      <Card title="Payroll Records">
        <div className="space-y-1 text-sm">
          {payrollRecords.map((r) => (
            <div key={r.id} className="flex justify-between items-center px-2 py-1">
              <div>
                <p className="text-ink">{staffNameFor(r.staff_id)} — {MONTHS[r.month - 1]} {r.year}</p>
                <p className="text-muted text-xs">
                  Net pay: {r.net_pay} (Basic {r.basic_salary} + Allowances {r.allowances} − NSSF {r.nssf_deduction})
                </p>
              </div>
              {r.status === "paid" ? (
                <span className="text-green-600 text-xs font-medium">Paid</span>
              ) : (
                <button
                  onClick={() => markPaid(r.id)}
                  className="text-school hover:text-school-dark text-xs font-medium"
                >
                  Mark Paid
                </button>
              )}
            </div>
          ))}
          {payrollRecords.length === 0 && (
            <p className="text-muted text-sm">No payroll records yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
