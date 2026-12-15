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

export default function FinancePage() {
  const [classes, setClasses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [feeStructures, setFeeStructures] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [feeForm, setFeeForm] = useState({
    school_class_id: "",
    term_id: "",
    day_amount: "",
    boarder_amount: "",
  });
  const [genForm, setGenForm] = useState({ term_id: "", school_class_id: "" });
  const [payForm, setPayForm] = useState({
    invoice_id: "",
    amount: "",
    method: "cash",
    reference: "",
  });

  async function loadAll() {
    setError("");
    try {
      const [c, t, f, i] = await Promise.all([
        api.get("/academic/classes"),
        api.get("/academic/terms"),
        api.get("/finance/fee-structures"),
        api.get("/finance/invoices"),
      ]);
      setClasses(c);
      setTerms(t);
      setFeeStructures(f);
      setInvoices(i);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function classNameFor(id) {
    return classes.find((c) => c.id === id)?.name || id;
  }
  function termNameFor(id) {
    return terms.find((t) => t.id === id)?.name || id;
  }

  async function submitFeeStructure(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/finance/fee-structures", {
        school_class_id: Number(feeForm.school_class_id),
        term_id: Number(feeForm.term_id),
        day_amount: Number(feeForm.day_amount),
        boarder_amount: Number(feeForm.boarder_amount),
      });
      setFeeForm({ school_class_id: "", term_id: "", day_amount: "", boarder_amount: "" });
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
      const payload = { term_id: Number(genForm.term_id) };
      if (genForm.school_class_id) payload.school_class_id = Number(genForm.school_class_id);
      const created = await api.post("/finance/invoices/generate", payload);
      setMessage(`Generated ${created.length} invoice(s).`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitPayment(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/finance/payments", {
        invoice_id: Number(payForm.invoice_id),
        amount: Number(payForm.amount),
        method: payForm.method,
        reference: payForm.reference || undefined,
      });
      setPayForm({ invoice_id: "", amount: "", method: "cash", reference: "" });
      setMessage("Payment recorded.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const statusColor = {
    unpaid: "text-red-600",
    partially_paid: "text-amber-600",
    paid: "text-green-600",
  };

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Finance</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      <Card title="Fee Structures">
        <form onSubmit={submitFeeStructure} className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <select
            value={feeForm.school_class_id}
            onChange={(e) => setFeeForm({ ...feeForm, school_class_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={feeForm.term_id}
            onChange={(e) => setFeeForm({ ...feeForm, term_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Day amount (UGX)"
            value={feeForm.day_amount}
            onChange={(e) => setFeeForm({ ...feeForm, day_amount: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <input
            type="number"
            placeholder="Boarder amount (UGX)"
            value={feeForm.boarder_amount}
            onChange={(e) => setFeeForm({ ...feeForm, boarder_amount: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <button className="col-span-2 bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Add Fee Structure
          </button>
        </form>
        <div className="space-y-1 text-sm">
          {feeStructures.map((f) => (
            <div key={f.id} className="flex justify-between px-2 py-1">
              <span>{classNameFor(f.school_class_id)} - {termNameFor(f.term_id)}</span>
              <span className="text-muted">Day: {f.day_amount} | Boarder: {f.boarder_amount}</span>
            </div>
          ))}
          {feeStructures.length === 0 && <p className="text-muted text-sm">No fee structures yet.</p>}
        </div>
      </Card>

      <Card title="Generate Invoices">
        <form onSubmit={submitGenerate} className="flex flex-wrap gap-2 mb-2">
          <select
            value={genForm.term_id}
            onChange={(e) => setGenForm({ ...genForm, term_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <select
            value={genForm.school_class_id}
            onChange={(e) => setGenForm({ ...genForm, school_class_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="">All classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Generate
          </button>
        </form>
      </Card>

      <Card title="Invoices">
        <div className="space-y-1 text-sm mb-4">
          {invoices.map((inv) => (
            <div key={inv.id} className="flex justify-between px-2 py-1">
              <span>Invoice #{inv.id} - Student {inv.student_id} - {termNameFor(inv.term_id)}</span>
              <span className={statusColor[inv.status]}>
                {inv.amount_paid}/{inv.amount_due} ({inv.status})
              </span>
            </div>
          ))}
          {invoices.length === 0 && <p className="text-muted text-sm">No invoices yet.</p>}
        </div>
      </Card>

      <Card title="Record Payment">
        <form onSubmit={submitPayment} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={payForm.invoice_id}
            onChange={(e) => setPayForm({ ...payForm, invoice_id: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          >
            <option value="">Invoice</option>
            {invoices.map((inv) => (
              <option key={inv.id} value={inv.id}>
                #{inv.id} - Student {inv.student_id} ({inv.status})
              </option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Amount"
            value={payForm.amount}
            onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            required
          />
          <select
            value={payForm.method}
            onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="cash">Cash</option>
            <option value="mtn_momo">MTN MoMo</option>
            <option value="airtel_momo">Airtel MoMo</option>
            <option value="bank">Bank</option>
          </select>
          <input
            placeholder="Reference (optional)"
            value={payForm.reference}
            onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <button className="col-span-2 bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
            Record Payment
          </button>
        </form>
      </Card>
    </div>
  );
}
