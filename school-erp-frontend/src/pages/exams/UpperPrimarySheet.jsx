// Report for P4 to P7: "REPORT FORM", core subjects out of 400, Division from aggregates.
import { SheetHeader, NameLine, Field, Write, ClassInitials, PromotionLine, Initials, pick, teacherOf } from "./reportParts";
import { commentsFor, promotionFor, isFinalTerm } from "./reportLogic";

const ROWS = [
  ["ENGLISH", /eng/i, true], ["MATHEMATICS", /math|mtc/i, true], ["S.S.T / R.E", /s\.?s\.?t|social/i, true],
  ["SCIENCE", /^\s*sci/i, true], ["LUGANDA", /luganda/i], ["AGRICULTURE", /agric/i], ["READING", /reading/i], ["WRITING", /writing/i],
];
const POINTS = { D1: 1, D2: 2, C3: 3, C4: 4, C5: 5, C6: 6, P7: 7, P8: 8, F9: 9 };
const divisionFor = (a) => (a <= 12 ? "1" : a <= 23 ? "2" : a <= 29 ? "3" : a <= 34 ? "4" : "U");
const summary = (list) => {
  const core = ROWS.slice(0, 4).map((row) => pick(list, row[1]));
  return {
    total: core.some(Boolean) ? core.reduce((t, x) => t + (x ? x.marks : 0), 0) : "",
    division: core.every(Boolean) ? divisionFor(core.reduce((t, x) => t + POINTS[x.grade], 0)) : "",
  };
};

// Same bands the system uses to grade and to work out the division.
const GRADES = [["D1", "90-100"], ["D2", "80-89"], ["C3", "75-79"], ["C4", "65-74"], ["C5", "60-64"], ["C6", "55-59"], ["P7", "50-54"], ["P8", "40-49"], ["F9", "0-39"]];
const DIVISIONS = [["Div 1", "4-12"], ["Div 2", "13-23"], ["Div 3", "24-29"], ["Div 4", "30-34"], ["U", "35-36"]];
const centre = { textAlign: "center" };

export default function UpperPrimarySheet({ r, cfg, setCfg }) {
  const end = summary(r.subjects);
  const auto = cfg.auto !== false;
  const words = commentsFor({ event: cfg.event,
    level: end.division,
    subjects: r.subjects.map((s) => ({ name: s.subject, pct: (Number(s.marks) / (s.full_marks || 100)) * 100 })),
  });
  const showPromo = cfg.promo === "always" || (cfg.promo !== "never" && isFinalTerm(r.term_name));
  const promo = showPromo ? promotionFor({ className: r.class_name, lower: false, division: end.division, total: end.total, hasMarks: end.total !== "" }) : "";

  return (
    <div className="sheet"><div className="frame">
      <SheetHeader r={r} title="REPORT FORM" />
      <NameLine r={r} />
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <Field label="DIVISION" value={end.division || "____"} />
        <Field label="NUMBER OF PUPILS" value={r.out_of} />
        <Field label="TERM" value={r.term_name.replace(/^term\s*/i, "")} />
        <Field label="YEAR" value={r.year} />
        <Field label="CLASS" value={r.class_name} />
      </div>

      <table className="up">
        <thead><tr>{["SUBJECTS", "FULL MARKS", "MARKS GAINED", "AGGREG.", "REMARKS", "SIGN"].map((h) => <th key={h} style={h === "SUBJECTS" ? undefined : centre}>{h}</th>)}</tr></thead>
        <tbody>
          {ROWS.map(([label, re, core]) => {
            const x = pick(r.subjects, re);
            return (
              <tr key={label}>
                <td><b>{label}</b></td>
                <td style={{ ...centre, color: "#b00" }}>{core ? 100 : ""}</td>
                <td style={centre}>{x?.marks}</td><td style={centre}>{x?.grade}</td><td>{x?.remark}</td>
                <td><Initials r={r} label={label} auto={x?.teacher || teacherOf(r, re)} cfg={cfg} setCfg={setCfg} /></td>
              </tr>
            );
          })}
          <tr><td><b>TOTAL</b></td><td style={{ ...centre, color: "#b00" }}>400</td><td style={centre}><b>{end.total}</b></td><td /><td /><td /></tr>
        </tbody>
      </table>

      <h3 style={{ textAlign: "center", fontSize: 14, fontWeight: 400, margin: "8px 0 4px" }}>MONTHLY - TERM RESULTS</h3>
      <table className="month">
        <thead><tr>{["", "ENG", "AGG", "SCI", "AGG", "MTC", "AGG", "SST", "AGG", "TOTAL", "DIVISION"].map((h, i) => <th key={i} style={centre}>{h}</th>)}</tr></thead>
        <tbody>
          {["1", "2"].map((n) => {
            const list = r.midterm?.[n]?.subjects;
            const s = summary(list);
            return (
              <tr key={n}>
                <td><b>MONTH {n}</b></td>
                {[0, 3, 1, 2].flatMap((i) => {
                  const x = pick(list, ROWS[i][1]);
                  return [<td key={`${i}m`} style={centre}>{x?.marks}</td>, <td key={`${i}g`} style={centre}>{x?.grade}</td>];
                })}
                <td style={centre}>{s.total}</td><td style={centre}>{s.division}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div style={{ marginTop: 8, textAlign: "center", fontWeight: 700 }}>GRADING SCALE</div>
      <table className="scale" style={{ fontSize: 11 }}>
        <tbody>
          <tr>{GRADES.map(([g]) => <th key={g} style={centre}>{g}</th>)}</tr>
          <tr>{GRADES.map(([g, range]) => <td key={g} style={centre}>{range}</td>)}</tr>
        </tbody>
      </table>
      <div style={{ fontSize: 11, marginTop: 3 }}>Aggregates: {DIVISIONS.map(([d, a]) => `${d} = ${a}`).join(", ")}</div>

      <Write label="Class Teacher's report:" mark={<ClassInitials r={r} cfg={cfg} setCfg={setCfg} />} after="Sign" text={auto ? words.teacher : ""} />
      <PromotionLine text={promo} />
      <Write label="Head Teacher's report:" after="Sign" signature={!!cfg.headSign} text={auto ? words.head : ""} />
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
        <Field label="Next term commences on" value={cfg.next || "____________"} />
        <Field label="This term ends on" value={cfg.ends || "____________"} />
        
      </div>
      <Write label="I have read and observed the report:" after="Signature" />
      <div style={{ textAlign: "center", color: "#b00", fontSize: 18, fontWeight: 700, marginTop: 10 }}>"Determined to succeed"</div>
    </div></div>
  );
}
