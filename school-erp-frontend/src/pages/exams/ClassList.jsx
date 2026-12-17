import { createPortal } from "react-dom";

const GRADES = ["D1", "D2", "C3", "C4", "C5", "C6", "P7", "P8", "F9"];
const CSS = `
.cl-print{display:none}
@media print{
  @page{size:A4 landscape;margin:10mm}
  #root{display:none!important}
  body{background:#fff!important;background-image:none!important}
  .cl-print{display:block;color:#000;font:11px "Times New Roman",serif}
  .cl-print h1{font-size:16px;margin:0;text-align:center}
  .cl-print p{margin:2px 0;text-align:center}
  .cl-print h2{font-size:12px;margin:14px 0 0}
  .cl-print table{display:table;width:100%;border-collapse:collapse;overflow:visible;margin-top:6px}
  .cl-print th,.cl-print td{border:1px solid #444;padding:2px 4px;text-align:center}
  .cl-print .l{text-align:left}
  .cl-print tr{break-inside:avoid}
}`;

export default function ClassList({ title, subjects, rows, dist, showAgg, showDiv }) {
  return createPortal(
    <div className="cl-print">
      <style>{CSS}</style>
      <h1>NOVIC DAY AND BOARDING PRIMARY SCHOOL</h1>
      <p><b>{title}</b></p>
      <p>Class performance list. Printed {new Date().toLocaleDateString("en-GB")}</p>
      <table>
        <thead>
          <tr>
            <th>No</th><th className="l">Name</th><th>Adm No</th>
            {subjects.map((s) => <th key={s.id}>{s.name}</th>)}
            <th>Total</th>{showAgg && <th>Agg</th>}{showDiv && <th>Div</th>}{showDiv && <th>Pos</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td>{i + 1}</td><td className="l">{r.name}</td><td>{r.adm}</td>
              {r.marks.map((m, j) => <td key={j}>{m}</td>)}
              <td><b>{r.total}</b></td>{showAgg && <td>{r.agg}</td>}{showDiv && <td><b>{r.div}</b></td>}{showDiv && <td>{r.pos}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Grades per subject</h2>
      <table>
        <thead><tr><th className="l">Subject</th>{GRADES.map((g) => <th key={g}>{g}</th>)}<th>Total</th></tr></thead>
        <tbody>
          {dist.map((d) => (
            <tr key={d.name}><td className="l">{d.name}</td>{d.counts.map((n, i) => <td key={i}>{n}</td>)}<td><b>{d.total}</b></td></tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body
  );
}
