import { useState } from "react";
import FinancePage from "./FinancePage";
import PayrollPage from "../payroll/PayrollPage";

const TABS = [
  { key: "fees", label: "Fees & Invoices" },
  { key: "payroll", label: "Payroll" },
];

export default function FinanceHub() {
  const [tab, setTab] = useState("fees");

  return (
    <div>
      <div className="px-4 sm:px-8 pt-4 sm:pt-6">
        <div className="inline-flex rounded-xl bg-black/[0.05] p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                tab === t.key ? "bg-white text-ink shadow-card" : "text-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tab === "fees" ? <FinancePage /> : <PayrollPage />}
    </div>
  );
}
