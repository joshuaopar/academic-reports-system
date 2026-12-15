import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../../api/client";

const ROWS = [
  ["ENGLISH", /eng/i, true], ["MATHEMATICS", /math|mtc/i, true], ["S.S.T / R.E", /s\.?s\.?t|social/i, true],
  ["SCIENCE", /^\s*sci/i, true], ["LUGANDA", /luganda/i], ["AGRICULTURE", /agric/i], ["READING", /reading/i], ["WRITING", /writing/i],
];
const POINTS = { D1: 1, D2: 2, C3: 3, C4: 4, C5: 5, C6: 6, P7: 7, P8: 8, F9: 9 };
const divisionFor = (a) => (a <= 12 ? "1" : a <= 23 ? "2" : a <= 29 ? "3" : a <= 34 ? "4" : "U");
const pick = (list, re) => (list || []).find((x) => re.test(x.subject));
const summary = (list) => {
  const core = ROWS.slice(0, 4).map((r) => pick(list, r[1]));
  const full = core.every(Boolean);
  return {
    total: core.some(Boolean) ? core.reduce((t, x) => t + (x ? x.marks : 0), 0) : "",
    division: full ? divisionFor(core.reduce((t, x) => t + POINTS[x.grade], 0)) : "",
  };
};
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const line = { flex: 1, border: "none", borderBottom: "1.5px dotted #000", font: "inherit", background: "transparent", minWidth: 0 };

export default function ReportCardPrint() {
  const { studentId } = useParams();
  const [query] = useSearchParams();
  const [terms, setTerms] = useState([]);
  const [termId, setTermId] = useState(query.get("term") || "");
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState("Loading...");
  const [cfg, setCfg] = useState(() => ({ next: "", ends: "", signs: {}, ...load("novic_report") }));

  useEffect(() => { try { localStorage.setItem("novic_report", JSON.stringify(cfg)); } catch { /* no storage */ } }, [cfg]);
  useEffect(() => {
    api.get("/academic/terms").then((t) => {
      setTerms(t);
      setTermId((old) => old || String((t.find((x) => x.is_current) || t[0])?.id || ""));
    }).catch((e) => setStatus(e.message));
  }, []);
  useEffect(() => {
    if (!termId) return;
    let stale = false;
    setReports([]); setStatus("Loading...");
    (async () => {
      const ids = studentId.startsWith("c")
        ? (await api.get(`/academics/class-roster/${studentId.slice(1)}`)).map((s) => s.id)
        : studentId.startsWith("s")
        ? (await api.get(`/marks/stream-roster/${studentId.slice(1)}`)).map((s) => s.id)
        : [studentId];
      const all = await Promise.all(ids.map((id) => api.get(`/academics/report/${id}/${termId}`)));
      if (!stale) { setReports(all); setStatus(all.length ? "" : "No learners in this class."); }
    })().catch((e) => { if (!stale) setStatus(e.message); });
    return () => { stale = true; };
  }, [studentId, termId]);

  const signKey = (r, label) => `${r.class_name}|${label}`;
  const field = (label, value) => (<span>{label}: <b style={{ textDecoration: "underline" }}>{value}</b></span>);
  const write = (label, after) => (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", gap: 6 }}><b>{label}</b><input style={line} /></div>
      <div style={{ display: "flex", gap: 6, marginTop: 12 }}><input style={line} /><b>{after}:</b><input style={{ ...line, flex: "0 0 40mm" }} /></div>
    </div>
  );

  return (
    <div style={{ background: "#e5e7eb", minHeight: "100vh", padding: "12px 0" }}>
      <style>{`
        .sheet{width:210mm;height:296mm;box-sizing:border-box;margin:0 auto 12px;background:#fff;color:#000;padding:8mm;font:13px "Times New Roman",serif;break-after:page;overflow:hidden}
        .frame{height:100%;box-sizing:border-box;border:9px double #4a1f24;padding:8mm}
        .sheet table{width:100%;border-collapse:collapse}
        .sheet th,.sheet td{border:1px solid #333;padding:3px 5px;text-align:left}
        @page{size:A4;margin:0}
        @media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.no-print{display:none!important}body{margin:0}.sheet{margin:0}}
      `}</style>
      <div className="no-print" style={{ width: "210mm", margin: "0 auto 12px", display: "flex", gap: 8 }}>
        <select value={termId} onChange={(e) => setTermId(e.target.value)}>
          {terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <input placeholder="Next term commences on" value={cfg.next} onChange={(e) => setCfg({ ...cfg, next: e.target.value })} />
        <input placeholder="This term ends on" value={cfg.ends} onChange={(e) => setCfg({ ...cfg, ends: e.target.value })} />
        <button onClick={() => window.print()} disabled={!reports.length}>Print</button>
        <span>{status}</span>
      </div>

      {reports.map((r) => {
        const end = summary(r.subjects);
        return (
          <div className="sheet" key={r.student.id}><div className="frame">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <img src="/badge.jpg" alt="School badge" style={{ height: 82 }} />
              <div style={{ flex: 1, textAlign: "center", fontWeight: 700, lineHeight: 1.7 }}>
                <div style={{ fontSize: 17 }}>NOVIC DAY AND BOARDING PRIMARY SCHOOL</div>
                <div>P.O BOX 78, KALUNGU - LUKAYA</div>
                <div>TEL: 0782-745413 / 0703-236614</div>
                <div style={{ fontSize: 15 }}>REPORT FORM</div>
              </div>
            </div>
            <div style={{ margin: "12px 0 4px" }}>{field("NAME", r.student.full_name)}</div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              {field("DIVISION", end.division || "____")}{field("NUMBER OF PUPILS", r.out_of)}
              {field("TERM", r.term_name.replace(/^term\s*/i, ""))}{field("YEAR", r.year)}{field("CLASS", r.class_name)}
            </div>
            <table>
              <thead><tr>{["SUBJECTS", "FULL MARKS", "MARKS GAINED", "AGGREG.", "REMARKS", "SIGN"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {ROWS.map(([label, re, core]) => {
                  const x = pick(r.subjects, re);
                  const key = signKey(r, label);
                  return (
                    <tr key={label}>
                      <td><b>{label}</b></td><td style={{ color: "#b00" }}>{core ? 100 : ""}</td>
                      <td>{x?.marks}</td><td>{x?.grade}</td><td>{x?.remark}</td>
                      <td><input value={cfg.signs[key] || x?.teacher || ""} aria-label={`Initials for ${label}`}
                        onChange={(e) => setCfg((c) => ({ ...c, signs: { ...c.signs, [key]: e.target.value } }))}
                        style={{ width: 40, border: "none", font: "inherit" }} /></td>
                    </tr>
                  );
                })}
                <tr><td><b>TOTAL</b></td><td style={{ color: "#b00" }}>400</td><td><b>{end.total}</b></td><td /><td /><td /></tr>
              </tbody>
            </table>
            <h3 style={{ textAlign: "center", fontSize: 14, margin: "10px 0 6px" }}>MONTHLY - TERM RESULTS</h3>
            <table>
              <thead><tr>{["", "ENG", "AGG", "SCI", "AGG", "MTC", "AGG", "SST", "AGG", "TOTAL", "DIVISION"].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
              <tbody>
                {["1", "2"].map((n) => {
                  const list = r.midterm?.[n]?.subjects;
                  const s = summary(list);
                  return (
                    <tr key={n}>
                      <td><b>MONTH {n}</b></td>
                      {[0, 3, 1, 2].flatMap((i) => {
                        const x = pick(list, ROWS[i][1]);
                        return [<td key={`${i}m`}>{x?.marks}</td>, <td key={`${i}g`}>{x?.grade}</td>];
                      })}
                      <td>{s.total}</td><td>{s.division}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {write("Class Teacher's report:", "Sign")}
            <div style={{ position: "relative" }}>
              {write("Head Teacher's report:", "Sign")}
              <img src="/head-signature.png" alt="" style={{ position: "absolute", right: 0, bottom: 2, height: 34 }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
              {field("Next term commences on", cfg.next || "____________")}{field("This term ends on", cfg.ends || "____________")}
            </div>
            {write("I have read and observed the report:", "Signature")}
            <div style={{ textAlign: "center", color: "#b00", fontSize: 18, fontWeight: 700, marginTop: 18 }}>"Determined to succeed"</div>
          </div></div>
        );
      })}
    </div>
  );
}

