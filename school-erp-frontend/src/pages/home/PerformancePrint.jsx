import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../../api/client";

const CSS = `
.dash-print{display:none}
@media print{
  @page{size:A4;margin:14mm}
  #root{display:none!important}
  body{background:#fff!important;background-image:none!important}
  .dash-print{display:block;color:#000;font:12px "Times New Roman",serif}
  .dash-print h1{font-size:18px;margin:0;text-align:center}
  .dash-print h2{font-size:14px;margin:14px 0 6px;border-bottom:1px solid #000}
  .dash-print table{display:table;width:100%;border-collapse:collapse;overflow:visible}
  .dash-print th,.dash-print td{border:1px solid #444;padding:4px 6px;text-align:left}
  .dash-print tr{break-inside:avoid}
}`;

export default function PerformancePrint({ data, ranked, exam, termId }) {
  const [term, setTerm] = useState(null);
  const [comment, setComment] = useState("");
  useEffect(() => {
    api.get("/academics/term-years").then((l) => setTerm(l.find((t) => String(t.id) === String(termId)))).catch(() => {});
  }, [termId]);
  const label = { 1: "Month 1", 2: "Month 2", end: "End of term" }[exam];
  const best = ranked[0];
  const last = ranked[ranked.length - 1];
  const weak = data.subjects[0];
  const remarks = [
    `The school average is ${data.average}%, and ${data.pass}% of marks are passes.`,
    ranked.length > 1
      ? `${best.name} performed best (${best.average}%). ${last.name} needs the most help (${last.average}%).`
      : `Only ${best.name} has marks so far.`,
    `The weakest subject across the school is ${weak.name} (${weak.average}%).`,
    data.learners.length ? `Learners averaging below 40% who need support: ${data.learners.length}.` : "No learner is averaging below 40%.",
  ];
  const table = (head, rows) => (
    <table>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  );

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add your remarks before printing (optional)"
          className="flex-1 min-w-[14rem] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" />
        <button onClick={() => window.print()} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium">Print report</button>
      </div>
      {createPortal(
        <div className="dash-print">
          <style>{CSS}</style>
          <h1>NOVIC DAY AND BOARDING PRIMARY SCHOOL</h1>
          <p style={{ textAlign: "center" }}>Academic Performance Report: {label}{term ? `, ${term.name} ${term.year}` : ""}</p>
          <h2>Remarks</h2>
          <ul>{remarks.map((r) => <li key={r}>{r}</li>)}</ul>
          <h2>Class performance</h2>
          {table(["Class", "Average", "Passes", "Weakest subject"],
            ranked.map((c) => [c.name, `${c.average}%`, `${c.pass}%`, `${c.subjects[0].name} (${c.subjects[0].average}%)`]))}
          {data.learners.length > 0 && (
            <>
              <h2>Learners to support</h2>
              {table(["Name", "Adm No", "Class", "Average", "Weakest subject"],
                data.learners.map((l) => [l.name, l.adm, l.class, `${l.average}%`, l.weakest]))}
            </>
          )}
          <h2>Head Teacher's remarks</h2>
          <p style={{ minHeight: 40 }}>{comment || "........................................................................................................................................"}</p>
          <p style={{ marginTop: 22 }}>Signature: ................................ Date: ................................</p>
        </div>, document.body)}
    </>
  );
}
