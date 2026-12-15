// Report for P1 to P3: "Termly Assessment Report", Set One / Two / Three, total out of 600.
import { SheetHeader, NameLine, Field, Write, ClassInitials, PromotionLine, Initials, pick, teacherOf } from "./reportParts";
import { commentsFor, promotionFor, isFinalTerm } from "./reportLogic";

const ROWS = [
  ["ENGLISH", /^\s*eng/i, 100],
  ["MATHEMATICS", /math|mtc/i, 100],
  ["LITERACY 1", /literacy/i, 100],
  ["LUGANDA", /luganda/i, 100],
  ["RELIGIOUS EDUCATION", /religio|^\s*r\.?e\b/i, 100],
  ["WRITING", /writing/i, 50],
  ["READING", /reading/i, 50],
];
const GRAND_TOTAL = ROWS.reduce((t, r) => t + r[2], 0); // 600

export function divisionForTotal(total, hasMarks) {
  if (!hasMarks) return "X";
  if (total >= 500) return "1";
  if (total >= 400) return "2";
  if (total >= 300) return "3";
  if (total >= 200) return "4";
  if (total >= 100) return "U";
  return "X";
}

// Judged as a percentage of the subject's full marks, so 40/50 counts like 80/100.
const remarkFor = (marks, full) => {
  if (marks === undefined || marks === null || marks === "") return "";
  const p = (Number(marks) / full) * 100;
  return p >= 90 ? "Excellent" : p >= 80 ? "Very good" : p >= 70 ? "Good"
    : p >= 60 ? "Fairly good" : p >= 50 ? "Fair" : p >= 40 ? "Weak" : "Needs help";
};

const money = (v) => (v != null && v !== "" && !isNaN(Number(v)) ? Number(v).toLocaleString("en-US") : "________");
const centre = { textAlign: "center" };
const BANDS = [["500-600", "DIV 1"], ["400-499", "DIV 2"], ["300-399", "DIV 3"], ["200-299", "DIV 4"], ["100-199", "U"], ["ABSENT", "X"]];

export default function LowerPrimarySheet({ r, cfg, setCfg }) {
  // Set One and Set Two come from the month entries, Set Three is the end-of-term exam.
  const sets = [r.midterm?.["1"]?.subjects, r.midterm?.["2"]?.subjects, r.subjects];
  const rows = ROWS.map(([label, re, fallbackFull]) => {
    const found = sets.map((list) => pick(list, re));
    const marks = found.map((x) => x?.marks);
    return {
      label,
      full: found.find((x) => x?.full_marks)?.full_marks ?? fallbackFull,
      marks,
      latest: marks[2] ?? marks[1] ?? marks[0], // remarks follow the latest set entered
      teacher: teacherOf(r, re) || found[2]?.teacher || found[0]?.teacher || found[1]?.teacher || "",
    };
  });
  const totals = [0, 1, 2].map((i) => ({
    has: rows.some((x) => x.marks[i] !== undefined),
    sum: rows.reduce((t, x) => t + (x.marks[i] !== undefined ? Number(x.marks[i]) : 0), 0),
  }));
  const division = divisionForTotal(totals[2].sum, totals[2].has);
  const termLabel = /^term/i.test(r.term_name) ? r.term_name : `Term ${r.term_name}`;

  const auto = cfg.auto !== false;
  const words = commentsFor({ event: cfg.event,
    level: totals[2].has ? division : "",
    subjects: rows.filter((x) => x.marks[2] !== undefined).map((x) => ({ name: x.label, pct: (Number(x.marks[2]) / x.full) * 100 })),
  });
  const showPromo = cfg.promo === "always" || (cfg.promo !== "never" && isFinalTerm(r.term_name));
  const promo = showPromo ? promotionFor({ className: r.class_name, lower: true, total: totals[2].sum, hasMarks: totals[2].has }) : "";

  return (
    <div className="sheet lower"><div className="frame">
      <style>{`@page lower{size:A4 landscape;margin:0}.sheet.lower{page:lower;width:297mm;height:209mm}.lower .frame th,.lower .frame td{padding:1px 5px}.lower .frame>div,.lower .frame>table{zoom:.92}`}</style>
      <SheetHeader r={r} title="TERMLY ASSESSMENT REPORT" />
      <NameLine r={r} />
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <Field label="Class" value={r.class_name} />
        <Field label="Term" value={termLabel} />
        <Field label="Academic Year" value={r.year} />
        <Field label="Date" value={cfg.date || new Date().toLocaleDateString("en-GB")} />
      </div>

      <table className="low">
        <thead><tr>{["SUBJECT", "FULL MARKS", "SET ONE", "SET TWO", "SET THREE", "REMARKS", "INITIALS"].map((h) => <th key={h} style={h === "SUBJECT" ? undefined : centre}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.label}>
              <td><b>{x.label}</b></td>
              <td style={{ ...centre, color: "#b00" }}>{x.full}</td>
              <td style={centre}>{x.marks[0]}</td><td style={centre}>{x.marks[1]}</td><td style={centre}>{x.marks[2]}</td>
              <td>{remarkFor(x.latest, x.full)}</td>
              <td><Initials r={r} label={x.label} auto={x.teacher} cfg={cfg} setCfg={setCfg} /></td>
            </tr>
          ))}
          <tr>
            <td><b>TOTAL</b></td><td style={{ ...centre, color: "#b00" }}>{GRAND_TOTAL}</td>
            {totals.map((t, i) => <td key={i} style={centre}><b>{t.has ? t.sum : ""}</b></td>)}
            <td /><td />
          </tr>
        </tbody>
      </table>
      <div style={{ textAlign: "right", marginTop: 6, fontSize: 14 }}>DIV: <b style={{ textDecoration: "underline" }}>{division}</b></div>

      <div style={{ marginTop: 6, textAlign: "center", fontWeight: 700 }}>GRADING</div>
      <table className="scale" style={{ fontSize: 12 }}>
        <tbody>
          <tr>{BANDS.map(([range]) => <td key={range} style={centre}>{range}</td>)}</tr>
          <tr>{BANDS.map(([range, d]) => <td key={range} style={centre}><b>{d}</b></td>)}</tr>
        </tbody>
      </table>

      <Write label="CLASS TEACHER'S REMARKS:" mark={<ClassInitials r={r} cfg={cfg} setCfg={setCfg} />} after="SIGNATURE" text={auto ? words.teacher : ""} />
      <PromotionLine text={promo} />
      <Write label="HEAD TEACHER'S COMMENT:" after="SIGNATURE" signature={!!cfg.headSign} text={auto ? words.head : ""} />

      <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between" }}><Field label="Next term commences on" value={cfg.next || "____________"} /><Field label="This term ends on" value={cfg.ends || "____________"} /></div>
      <div style={{ border: "1px solid #333", padding: "3px 8px", marginTop: 8, width: "65mm" }}>
        <b style={{ textDecoration: "underline" }}>SCHOOL FEES:</b>
        <div><b>DAY:</b> SHS. {money(cfg.dayFee || r.fees?.day)}</div>
        <div><b>BOARDERS:</b> SHS. {money(cfg.boarderFee || r.fees?.boarder)}</div>
      </div>
      <div style={{ textAlign: "center", color: "#4a1f24", fontSize: 18, fontWeight: 700, marginTop: 14, letterSpacing: 2 }}>"DETERMINED TO SUCCEED"</div>
    </div></div>
  );
}
