import { useEffect, useState } from "react";
import { api } from "../../api/client";

const CATEGORIES = ["Food and kitchen", "Stationery", "Cleaning", "Boarding and dormitory", "Uniforms", "Sports", "Other"];
const UNITS = ["bags", "kg", "litres", "packets", "pieces", "boxes", "reams", "bottles"];
const field = "rounded-lg border border-gray-200 px-3 py-2 text-sm bg-white";
const btn = "bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50";
const ghost = "rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-ink hover:bg-black/5";
const fmt = (n) => String(Math.round(Number(n) * 1000) / 1000);
const when = (iso) =>
  iso ? new Date(iso).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

function Card({ title, children }) {
  return (
    <div className="bg-surface rounded-2xl shadow-card p-5 mb-6">
      {title && <h2 className="text-sm font-semibold text-ink mb-3">{title}</h2>}
      {children}
    </div>
  );
}

function Block({ label, value, tone }) {
  return (
    <div className={`rounded-xl px-3 py-3 text-center ${tone}`}>
      <div className="text-2xl font-semibold leading-tight">{value}</div>
      <div className="text-xs font-medium">{label}</div>
    </div>
  );
}

export default function InventoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", category: CATEGORIES[0], unit: "", quantity: "", reorder_level: "" });
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [panel, setPanel] = useState(null);
  const [move, setMove] = useState({ quantity: "", note: "" });
  const [edit, setEdit] = useState({ name: "", category: "", unit: "", reorder_level: "" });
  const [history, setHistory] = useState([]);

  async function load() {
    try {
      setItems(await api.get("/inventory/items"));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  function openPanel(item, mode) {
    setError(""); setMessage("");
    setPanel({ id: item.id, mode });
    if (mode === "in" || mode === "out") setMove({ quantity: "", note: "" });
    if (mode === "edit") setEdit({ name: item.name, category: item.category, unit: item.unit, reorder_level: String(item.reorder_level) });
    if (mode === "history") {
      setHistory([]);
      api.get(`/inventory/items/${item.id}/history`).then(setHistory).catch((e) => setError(e.message));
    }
  }

  async function addItem(e) {
    e.preventDefault();
    setError(""); setMessage(""); setBusy(true);
    try {
      await api.post("/inventory/items", {
        name: form.name,
        category: form.category,
        unit: form.unit,
        quantity: Number(form.quantity || 0),
        reorder_level: Number(form.reorder_level || 0),
      });
      setMessage(`Added ${form.name.trim()}.`);
      setForm({ name: "", category: form.category, unit: "", quantity: "", reorder_level: "" });
      await load();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  async function saveMove(e, item) {
    e.preventDefault();
    setError(""); setMessage("");
    const qty = Number(move.quantity);
    if (!(qty > 0)) return setError("Enter a quantity above zero.");
    setBusy(true);
    try {
      await api.post(`/inventory/items/${item.id}/move`, { kind: panel.mode, quantity: qty, note: move.note });
      setMessage(panel.mode === "in"
        ? `Added ${fmt(qty)} ${item.unit} to ${item.name}.`
        : `Removed ${fmt(qty)} ${item.unit} from ${item.name}.`);
      setPanel(null);
      await load();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  async function saveEdit(e, item) {
    e.preventDefault();
    setError(""); setMessage(""); setBusy(true);
    try {
      await api.patch(`/inventory/items/${item.id}`, { ...edit, reorder_level: Number(edit.reorder_level || 0) });
      setMessage(`Saved ${edit.name.trim()}.`);
      setPanel(null);
      await load();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  async function archive(item) {
    if (!window.confirm(`Remove ${item.name} from the stock list? Its history is kept.`)) return;
    setError(""); setMessage(""); setBusy(true);
    try {
      await api.patch(`/inventory/items/${item.id}`, { is_active: false });
      setMessage(`${item.name} removed from the list.`);
      setPanel(null);
      await load();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  const categories = [...new Set([...CATEGORIES, ...items.map((i) => i.category)])];
  const needs = items.filter((i) => i.low || i.out);
  const shown = items.filter((i) => {
    if (cat && i.category !== cat) return false;
    if (lowOnly && !(i.low || i.out)) return false;
    if (q.trim() && !i.name.toLowerCase().includes(q.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <div className="p-4 sm:p-8 max-w-4xl">
      <style>{`
        .print-only{display:none}
        @media print{
          aside,.no-print{display:none !important}
          .print-only{display:block !important}
          .print-only table{width:100%;border-collapse:collapse;font-size:12px}
          .print-only th,.print-only td{border:1px solid #333;padding:4px 6px;text-align:left}
        }
      `}</style>

      <div className="print-only">
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Novic Day and Boarding Primary School: stock list</h2>
        <p style={{ fontSize: 12, marginBottom: 8 }}>Printed {new Date().toLocaleDateString()}</p>
        <table>
          <thead>
            <tr><th>Item</th><th>Category</th><th>Unit</th><th>In stock</th><th>Reorder level</th><th>Status</th></tr>
          </thead>
          <tbody>
            {shown.map((i) => (
              <tr key={i.id}>
                <td>{i.name}</td><td>{i.category}</td><td>{i.unit}</td><td>{fmt(i.quantity)}</td>
                <td>{fmt(i.reorder_level)}</td><td>{i.out ? "Out of stock" : i.low ? "Low" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="no-print">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-semibold text-ink">Inventory</h1>
          <button className={ghost} onClick={() => window.print()} disabled={!shown.length}>Print stock list</button>
        </div>

        {error && <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>}
        {message && <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>}

        <div className="grid grid-cols-3 gap-3 mb-6">
          <Block label="Items" value={items.length} tone="bg-blue-50 text-blue-800" />
          <Block label="Low stock" value={items.filter((i) => i.low).length} tone="bg-amber-100 text-amber-800" />
          <Block label="Out of stock" value={items.filter((i) => i.out).length} tone="bg-red-100 text-red-800" />
        </div>

        {needs.length > 0 && (
          <div className="mb-6 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
            <b>Needs restocking:</b>{" "}
            {needs.map((i) => `${i.name} (${fmt(i.quantity)} ${i.unit})`).join(", ")}
          </div>
        )}

        <Card title="Add an item">
          <form onSubmit={addItem} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input className={field} placeholder="Item name, e.g. Maize flour" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <select className={field} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input className={field} list="inv-units" placeholder="Unit, e.g. bags" value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })} required />
            <datalist id="inv-units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
            <input className={field} type="number" step="any" min="0" placeholder="Opening quantity" value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            <input className={field} type="number" step="any" min="0" placeholder="Reorder level (warn me at or below)" value={form.reorder_level}
              onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} />
            <button className={`${btn} sm:col-span-2`} disabled={busy}>Add item</button>
          </form>
        </Card>

        <Card title="Stock">
          <div className="flex flex-wrap gap-2 mb-3">
            <input className={`${field} flex-1 min-w-[10rem]`} placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className={field} value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              Low or out only
            </label>
          </div>

          {loading && <p className="text-sm text-muted">Loading...</p>}
          {!loading && shown.length === 0 && (
            <p className="text-sm text-muted">{items.length ? "No items match." : "No items yet. Add your first item above."}</p>
          )}

          {shown.map((i) => {
            const mode = panel?.id === i.id ? panel.mode : null;
            return (
              <div key={i.id} className="border-t border-gray-100 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[10rem]">
                    <p className="text-ink font-medium">{i.name}</p>
                    <p className="text-muted text-xs">{i.category} · reorder at {fmt(i.reorder_level)} {i.unit}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-ink font-semibold">{fmt(i.quantity)}</span>{" "}
                    <span className="text-muted text-xs">{i.unit}</span>{" "}
                    {i.out && <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-xs font-medium">Out of stock</span>}
                    {i.low && <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-xs font-medium">Low</span>}
                  </div>
                  <div className="flex gap-1.5">
                    <button className={ghost} onClick={() => openPanel(i, "in")}>Stock in</button>
                    <button className={ghost} onClick={() => openPanel(i, "out")}>Stock out</button>
                    <button className={ghost} onClick={() => openPanel(i, "history")}>History</button>
                    <button className={ghost} onClick={() => openPanel(i, "edit")}>Edit</button>
                  </div>
                </div>

                {(mode === "in" || mode === "out") && (
                  <form onSubmit={(e) => saveMove(e, i)} className="mt-2 flex flex-wrap items-center gap-2 bg-gray-50 rounded-xl p-3">
                    <input className={`${field} w-40`} type="number" step="any" min="0" autoFocus
                      placeholder={`Quantity (${i.unit})`} value={move.quantity}
                      onChange={(e) => setMove({ ...move, quantity: e.target.value })} />
                    <input className={`${field} flex-1 min-w-[10rem]`}
                      placeholder={mode === "in" ? "Note, e.g. Received from supplier" : "Note, e.g. Issued to kitchen"}
                      value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} />
                    <button className={btn} disabled={busy}>{mode === "in" ? "Add stock" : "Remove stock"}</button>
                    <button type="button" className={ghost} onClick={() => setPanel(null)}>Cancel</button>
                  </form>
                )}

                {mode === "history" && (
                  <div className="mt-2 bg-gray-50 rounded-xl p-3 overflow-x-auto">
                    {history.length === 0 ? (
                      <p className="text-xs text-muted">No movements yet.</p>
                    ) : (
                      <table className="text-xs min-w-full">
                        <thead>
                          <tr className="text-left text-muted">
                            <th className="pr-3 py-1">When</th><th className="pr-3">Change</th>
                            <th className="pr-3">Balance</th><th className="pr-3">Note</th><th>By</th>
                          </tr>
                        </thead>
                        <tbody>
                          {history.map((h) => (
                            <tr key={h.id} className="border-t border-gray-200">
                              <td className="pr-3 py-1 whitespace-nowrap">{when(h.created_at)}</td>
                              <td className={`pr-3 font-medium ${h.kind === "in" ? "text-green-700" : "text-red-700"}`}>
                                {h.kind === "in" ? "+" : "-"}{fmt(h.quantity)}
                              </td>
                              <td className="pr-3">{fmt(h.balance_after)}</td>
                              <td className="pr-3">{h.note}</td>
                              <td>{h.by}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    <button className={`${ghost} mt-2`} onClick={() => setPanel(null)}>Close</button>
                  </div>
                )}

                {mode === "edit" && (
                  <form onSubmit={(e) => saveEdit(e, i)} className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-gray-50 rounded-xl p-3">
                    <input className={field} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required />
                    <select className={field} value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                      {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input className={field} list="inv-units" value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} required />
                    <input className={field} type="number" step="any" min="0" placeholder="Reorder level" value={edit.reorder_level}
                      onChange={(e) => setEdit({ ...edit, reorder_level: e.target.value })} />
                    <div className="flex gap-2 sm:col-span-2">
                      <button className={btn} disabled={busy}>Save</button>
                      <button type="button" className={ghost} onClick={() => setPanel(null)}>Cancel</button>
                      <button type="button" className="ml-auto text-xs font-medium text-red-700" onClick={() => archive(i)}>Remove from list</button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </Card>
      </div>
    </div>
  );
}
