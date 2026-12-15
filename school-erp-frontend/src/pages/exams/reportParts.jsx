// Shared pieces used by both report layouts (lower and upper primary).
export const isLowerPrimary = (className = "") =>
  /^\s*(primary|p\.?)\s*(1|2|3|one|two|three)\s*$/i.test(className);

export const photoSrc = (url) => (url ? `${import.meta.env.VITE_API_URL || ""}${url}` : null);

export const pick = (list, re) => (list || []).find((x) => re.test(x.subject));

// Initials of the teacher of a subject in this learner's stream (the backend sends them for every subject).
export const teacherOf = (r, re) => {
  const key = Object.keys(r.teachers || {}).find((n) => re.test(n));
  return key ? r.teachers[key] : "";
};

export const dotted = { flex: 1, border: "none", borderBottom: "1.5px dotted #000", font: "inherit", background: "transparent", minWidth: 0 };

export const Field = ({ label, value }) => (<span>{label}: <b style={{ textDecoration: "underline" }}>{value}</b></span>);

// Teacher initials box (auto-filled, editable, remembered between prints).
export function Initials({ r, label, auto, cfg, setCfg }) {
  const key = `${r.class_name}|${label}`;
  return (
    <input
      value={cfg.signs?.[key] ?? auto ?? ""}
      aria-label={`Initials for ${label}`}
      onChange={(e) => setCfg((c) => ({ ...c, signs: { ...(c.signs || {}), [key]: e.target.value } }))}
      style={{ width: 44, border: "none", font: "inherit", fontWeight: 700, background: "transparent" }}
    />
  );
}

// Splits a comment over the two dotted lines
export function splitText(text = "", first = 66, second = 62) {
  let a = "";
  let b = "";
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    if (!b && `${a} ${w}`.trim().length <= first) a = `${a} ${w}`.trim();
    else b = `${b} ${w}`.trim();
  }
  return [a, b.slice(0, second + 20)];
}

// A written comment (two dotted lines) plus a signature line.
// text pre-fills the comment (still editable). signature=true prints the head teacher's signature image.
export function Write({ label, after, signature, text, mark }) {
  const [l1, l2] = splitText(text);
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: "flex", gap: 6 }}><b>{label}</b><input key={`a${l1}`} defaultValue={l1} style={dotted} /></div>
      <div style={{ display: "flex", gap: 6, marginTop: 9, alignItems: "flex-end" }}>
        <input key={`b${l2}`} defaultValue={l2} style={dotted} />
        <b>{after}:</b>
        <span style={{ flex: "0 0 40mm", position: "relative", display: "flex" }}>
          {mark || <input style={dotted} />}
          {signature && (
            <img src="/head-signature.png" alt="" style={{ position: "absolute", left: "50%", bottom: -4, height: 28, maxWidth: "90%", objectFit: "contain", transform: "translateX(-50%)", mixBlendMode: "multiply" }} />
          )}
        </span>
      </div>
    </div>
  );
}

// "RESULT: PROMOTED TO P5" (editable before printing)
export function PromotionLine({ text }) {
  if (!text) return null;
  return (
    <div style={{ marginTop: 8, display: "flex", gap: 6, alignItems: "baseline" }}>
      <b>RESULT:</b>
      <input key={text} defaultValue={text} style={{ ...dotted, fontWeight: 700, letterSpacing: 0.5, borderBottom: "1.5px solid #000" }} />
    </div>
  );
}

// Badge + school name on the left and centre, learner photo on the right.
export function SheetHeader({ r, title }) {
  const src = photoSrc(r.student.photo_url);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <img src="/badge.jpg" alt="School badge" style={{ height: 82 }} />
      <div style={{ flex: 1, textAlign: "center", fontWeight: 700, lineHeight: 1.6 }}>
        <div style={{ fontSize: 17 }}>NOVIC DAY AND BOARDING PRIMARY SCHOOL</div>
        <div>P.O BOX 78, KALUNGU - LUKAYA</div>
        <div>TEL: 0782-745413 / 0703-236614</div>
        <div style={{ fontSize: 15, textDecoration: "underline" }}>{title}</div>
      </div>
      <div style={{ width: "27mm", height: "33mm", border: "1px solid #333", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#666", overflow: "hidden", flex: "0 0 auto" }}>
        {src ? <img src={src} alt="Learner" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "PHOTO"}
      </div>
    </div>
  );
}

// NAME on the left, ADM NO on the right.
export const NameLine = ({ r }) => (
  <div style={{ display: "flex", justifyContent: "space-between", margin: "10px 0 4px" }}>
    <Field label="NAME" value={r.student.full_name} />
    <Field label="ADM NO" value={r.student.admission_number || "________"} />
  </div>
);

export function ClassInitials({ r, cfg, setCfg }) {
  const key = `${r.class_name}|${r.student.stream_id || ""}|classteacher`;
  return (
    <input value={cfg.signs?.[key] ?? r.class_teacher ?? ""} aria-label="Class teacher initials"
      onChange={(e) => setCfg((c) => ({ ...c, signs: { ...(c.signs || {}), [key]: e.target.value } }))}
      style={{ ...dotted, width: "100%", textAlign: "center", fontWeight: 700 }} />
  );
}
