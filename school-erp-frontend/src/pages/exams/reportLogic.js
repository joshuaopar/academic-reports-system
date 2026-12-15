// Rules for promotion and the automatic comments. Change the numbers below if your school's rule differs.
export const PASS = {
  upperMaxDivision: 3, // P4 to P7: Division 1, 2 or 3 is promoted
  lowerMinTotal: 300,  // P1 to P3: a total of 300 or more out of 600 is promoted
};

const RANK = { "1": 1, "2": 2, "3": 3, "4": 4, U: 5 };
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

export const titleCase = (s = "") => String(s).toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

export const isFinalTerm = (termName = "") => /\b(3|iii|three)\b/i.test(termName);

function levelOf(name = "") {
  const t = String(name).trim();
  let m = t.match(/^p\.?\s*(\d)$/i);
  if (m) return Number(m[1]);
  m = t.match(/^primary\s*(\d|one|two|three|four|five|six|seven)$/i);
  if (m) return WORDS[m[1].toLowerCase()] || Number(m[1]);
  return null;
}

export function nextClassName(name = "") {
  const n = levelOf(name);
  return n && n < 7 ? `P${n + 1}` : null;
}

// "PROMOTED TO P5", "ADVISED TO REPEAT P4" or "COMPLETED PRIMARY SCHOOL"
export function promotionFor({ className, lower, division, total, hasMarks }) {
  if (!hasMarks) return "";
  if (!lower && !division) return ""; // P4 to P7 need all four core subjects
  const passed = lower ? total >= PASS.lowerMinTotal : (RANK[division] || 9) <= PASS.upperMaxDivision;
  const n = levelOf(className);
  const label = String(className || "").toUpperCase();
  if (!passed) return `ADVISED TO REPEAT ${label}`;
  return n === 7 ? "COMPLETED PRIMARY SCHOOL" : `PROMOTED TO ${nextClassName(className) || ""}`.trim();
}

const MAX_LEN = 146; // two dotted lines on the report hold about this much

const LEVEL_NOTE = {
  "1": "Excellent work.", "2": "Very good work.", "3": "Fair work, aim higher.",
  "4": "Weak work, more effort needed.", U: "Unsatisfactory, serious effort needed.",
};
const HEAD_TEACHER = {
  "1": "Excellent results. Congratulations, keep it up.",
  "2": "Very good results. Aim for the very top next term.",
  "3": "Fair results. Greater effort is needed in the weak subjects.",
  "4": "Weak results. Parents and teachers must work together to help.",
  U: "Poor results. Urgent attention and close supervision at home and school.",
};
// Practical advice for the class teacher's comment, by subject.
const ADVICE = [
  [/math|mtc/i, "practise sums and tables daily"],
  [/eng/i, "read a story daily and write sentences"],
  [/sci/i, "revise notes and learn key terms"],
  [/s\.?s\.?t|social/i, "revise notes and the map"],
  [/luganda/i, "read and write Luganda daily"],
  [/literacy/i, "practise sounds and read aloud"],
  [/read/i, "read aloud at home daily"],
  [/writ/i, "practise neat handwriting daily"],
  [/relig/i, "revise lessons and memory verses"],
  [/agric/i, "revise crops and animals"],
];
const tipFor = (name) => (ADVICE.find(([re]) => re.test(name)) || [null, "revise daily and ask for help"])[1];

// level is the division: "1" to "4", "U" or "X" (absent). subjects is [{ name, pct }].
const withEvent = (head, event) => {
  if (!event) return head;
  const note = `Parents, please note: ${event.title} on ${event.date}.${event.kind === "exam" ? " Prepare well." : ""}`;
  const both = `${head} ${note}`.trim();
  return both.length <= MAX_LEN ? both : note.slice(0, MAX_LEN);
};

export function commentsFor({ level, subjects = [], event = null }) {
  if (!level) return { teacher: "", head: "" };
  if (level === "X") return { teacher: "Marks are incomplete or the learner was absent. See the class teacher.", head: withEvent("", event) };
  const sorted = subjects.filter((s) => Number.isFinite(s.pct)).sort((a, b) => a.pct - b.pct);
  const weak = sorted.filter((s) => s.pct < 60).slice(0, 2);
  const best = sorted[sorted.length - 1];
  const parts = [LEVEL_NOTE[level] || ""];
  weak.forEach((s) => parts.push(`${titleCase(s.name)}: ${tipFor(s.name)}.`));
  if (!weak.length && best && best.pct >= 80) parts.push(`Well done in ${titleCase(best.name)}.`);
  let teacher = "";
  for (const p of parts.filter(Boolean)) {
    if (`${teacher} ${p}`.trim().length <= MAX_LEN) teacher = `${teacher} ${p}`.trim();
  }
  return { teacher, head: withEvent(HEAD_TEACHER[level] || "", event) };
}
