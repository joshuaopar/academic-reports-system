import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../../api/client";
import { isLowerPrimary } from "./reportParts";
import LowerPrimarySheet from "./LowerPrimarySheet";
import UpperPrimarySheet from "./UpperPrimarySheet";

const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };

// Maroon band with a repeating white diamond pattern (the school's report border).
const TILE = "<svg xmlns='http://www.w3.org/2000/svg' width='54' height='54'><defs><pattern id='p' width='18' height='18' patternUnits='userSpaceOnUse'><rect width='18' height='18' fill='#4a1f24'/><polygon points='9,1.5 16.5,9 9,16.5 1.5,9' fill='none' stroke='#ffffff' stroke-width='1.3'/><polygon points='9,5 13,9 9,13 5,9' fill='#ffffff'/></pattern></defs><rect width='54' height='54' fill='url(#p)'/></svg>";
const FRAME = `url("data:image/svg+xml,${encodeURIComponent(TILE)}")`;

export default function ReportCardPrint() {
  const { studentId } = useParams();
  const [query] = useSearchParams();
  const [terms, setTerms] = useState([]);
  const [termId, setTermId] = useState(query.get("term") || "");
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState("Loading...");
  const [cfg, setCfg] = useState(() => ({ next: "", ends: "", signs: {}, ...load("novic_report") }));
  const [cal, setCal] = useState([]);
  useEffect(() => { api.get("/calendar").then(setCal).catch(() => {}); }, []);
  const [evs, setEvs] = useState([]);
  useEffect(() => { api.get("/calendar/events").then(setEvs).catch(() => {}); }, []);

  useEffect(() => { try { localStorage.setItem("novic_report", JSON.stringify(cfg)); } catch { /* no storage */ } }, [cfg]);
  useEffect(() => {
    api.get("/academics/term-years").then((t) => {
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

  const nextStart = (() => {
    const all = cal.slice().reverse().flatMap((y) => y.terms);
    const i = all.findIndex((t) => String(t.id) === String(termId));
    const d = i >= 0 && all[i + 1]?.start_date;
    return d ? new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
  })();
  const fmt = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const termNow = cal.flatMap((y) => y.terms).find((t) => String(t.id) === String(termId));
  const today = new Date().toISOString().slice(0, 10);
  const horizon = (() => { const all = cal.slice().reverse().flatMap((y) => y.terms); const i = all.findIndex((t) => String(t.id) === String(termId)); return all[i + 1]?.end_date || termNow?.end_date || ""; })();
  const coming = evs.filter((e) => ["event", "exam"].includes(e.kind) && e.day >= today && (!horizon || e.day <= horizon))[0];
  const sheetCfg = { ...cfg, next: nextStart || cfg.next, ends: termNow?.end_date ? fmt(termNow.end_date) : cfg.ends,
    event: coming ? { title: coming.title.slice(0, 40), kind: coming.kind, date: fmt(coming.day) } : null };

  return (
    <div style={{ background: "#e5e7eb", minHeight: "100vh", padding: "12px 0" }}>
      <style>{`
        .sheet{width:210mm;height:296mm;box-sizing:border-box;margin:0 auto 12px;background:#fff;color:#000;padding:6mm;font:13px "Times New Roman",serif;break-after:page;page-break-after:always;overflow:hidden}
        .sheet:last-child{break-after:auto;page-break-after:auto}
        .frame{height:100%;box-sizing:border-box;border:18px solid transparent;border-image:${FRAME} 18 / 18px round;padding:4mm 6mm;background:#fff}
        .sheet table{width:100%;border-collapse:collapse}
        .sheet th,.sheet td{border:1px solid #333;padding:2px 5px;text-align:left;line-height:1.25}
        .sheet th{font-size:12px}
        /* classy */
.sheet .frame{display:flex;flex-direction:column}
.sheet .frame>div:first-child{border-bottom:3px double #c9a75a;padding-bottom:6px}
.sheet .frame>div:first-child>div>div:first-child{color:#4a1f24;font-size:19px!important}
.sheet .frame>div:first-child>div>div:last-child{display:inline-block;background:#4a1f24;color:#fff;padding:2px 18px;letter-spacing:2px;text-decoration:none!important;border-bottom:3px solid #c9a75a}
.sheet .frame>div:nth-child(2),.sheet .frame>div:nth-child(3){background:#fbf7ec;padding:4px 10px;border-left:4px solid #4a1f24}
.sheet .frame>div:nth-child(2){margin:8px 0 0!important}
.sheet table{display:table;width:100%;table-layout:fixed;overflow:visible;border:2px solid #4a1f24}
.sheet thead th:first-child{width:26%}
.sheet thead th:nth-child(11){width:11%}
.sheet th,.sheet td{border:1px solid #bfa6a9;padding:6px 6px}
.sheet th{background:#4a1f24;color:#fff;font-size:11px}
.sheet th:nth-last-child(11),.sheet th:nth-last-child(11)~th{padding:4px 1px;font-size:10px}
.sheet tbody tr:nth-child(even) td{background:#fbf7ec}
.sheet thead+tbody tr:last-child td:first-child:nth-last-child(-n+7),.sheet thead+tbody tr:last-child td:first-child:nth-last-child(-n+7)~td{background:#f1e6c8;font-weight:700;border-top:2px solid #4a1f24}
.sheet h3{color:#4a1f24;font-weight:700!important;letter-spacing:1px}
.sheet .frame>div:last-child{margin-top:auto!important;border-top:3px double #c9a75a;padding-top:4px}
/* light */
.sheet .frame>div:first-child>div>div:first-child{color:#000}
.sheet .frame>div:first-child>div>div:last-child{background:#fbf8f8;color:#333;border-bottom:1px solid #d8cccd}
.sheet .frame>div:nth-child(2),.sheet .frame>div:nth-child(3){border-left:2px solid #d8cccd}
.sheet table{border:1px solid #bbb}
.sheet th,.sheet td{border:1px solid #ccc}
.sheet th{background:#faf6f6;color:#000}
.sheet thead+tbody tr:last-child td:first-child:nth-last-child(-n+7),.sheet thead+tbody tr:last-child td:first-child:nth-last-child(-n+7)~td{background:#f7f3f3;border-top:1px solid #bbb}
.sheet h3{color:#000}
.sheet img[alt="School badge"]{mix-blend-mode:multiply}
        @page{size:A4;margin:0}
        @media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.no-print{display:none!important}body{margin:0}.sheet{margin:0}}
      `}</style>
      <div className="no-print" style={{ width: "210mm", margin: "0 auto 12px", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <select value={termId} onChange={(e) => setTermId(e.target.value)}>
          {terms.filter((t) => t.year === terms.find((x) => String(x.id) === String(termId))?.year).map((t) => <option key={t.id} value={t.id}>{t.name} {t.year}</option>)}
        </select>
        <input placeholder="Next term commences on" disabled={!!nextStart} value={sheetCfg.next} onChange={(e) => setCfg({ ...cfg, next: e.target.value })} />
        <input placeholder="Report date" value={cfg.date || ""} onChange={(e) => setCfg({ ...cfg, date: e.target.value })} />
        
        <input placeholder="Day fees (P1-P3)" value={cfg.dayFee || ""} onChange={(e) => setCfg({ ...cfg, dayFee: e.target.value })} />
        <input placeholder="Boarders fees (P1-P3)" value={cfg.boarderFee || ""} onChange={(e) => setCfg({ ...cfg, boarderFee: e.target.value })} />
        <label style={{ fontSize: 13 }}>
          <input type="checkbox" checked={!!cfg.headSign} onChange={(e) => setCfg({ ...cfg, headSign: e.target.checked })} /> Head teacher's signature
        </label>
        <select value={cfg.promo || "auto"} onChange={(e) => setCfg({ ...cfg, promo: e.target.value })}>
          <option value="auto">Promotion: Term 3 only</option>
          <option value="always">Promotion: show</option>
          <option value="never">Promotion: hide</option>
        </select>
        <label style={{ fontSize: 13 }}>
          <input type="checkbox" checked={cfg.auto !== false} onChange={(e) => setCfg({ ...cfg, auto: e.target.checked })} /> Automatic comments
        </label>
        <button onClick={() => window.print()} disabled={!reports.length}>Print</button>
        <span>{status}</span>
      </div>

      {reports.map((r) => (isLowerPrimary(r.class_name)
        ? <LowerPrimarySheet key={r.student.id} r={r} cfg={sheetCfg} setCfg={setCfg} />
        : <UpperPrimarySheet key={r.student.id} r={r} cfg={sheetCfg} setCfg={setCfg} />))}
    </div>
  );
}
