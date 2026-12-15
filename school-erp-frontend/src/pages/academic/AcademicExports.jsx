import { useEffect, useState } from "react";
import { api } from "../../api/client";

function csvEscape(v) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function downloadCsv(filename, rows) {
  const csv = "\uFEFF" + rows.map((r) => r.map(csvEscape).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function Card({ title, note, children }) {
  return (
    <div className="bg-surface rounded-3xl shadow-card p-4 sm:p-5 mb-4">
      <h2 className="text-sm font-semibold text-ink mb-1">{title}</h2>
      {note && <p className="text-muted text-sm mb-3">{note}</p>}
      {children}
    </div>
  );
}

const btn =
  "w-full sm:w-auto bg-school hover:bg-school-dark text-white rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-50";

export default function AcademicExports() {
  const [students, setStudents] = useState([]);
  const [streams, setStreams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pleClassId, setPleClassId] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      const res = await Promise.allSettled([
        api.get("/students"),
        api.get("/academic/streams"),
        api.get("/academic/classes"),
        api.get("/staff"),
      ]);
      if (res[0].status === "fulfilled") setStudents(res[0].value);
      if (res[1].status === "fulfilled") setStreams(res[1].value);
      if (res[2].status === "fulfilled") setClasses(res[2].value);
      if (res[3].status === "fulfilled") setStaff(res[3].value);
      if (res.some((r) => r.status === "rejected")) {
        setError("Some data could not be loaded, so parts of the exports may be empty.");
      }
      setLoading(false);
    }
    load();
  }, []);

  const sortedClasses = [...classes].sort((a, b) => (a.level_order || 0) - (b.level_order || 0));
  const streamOf = (id) => streams.find((s) => s.id === id);
  const classNameOf = (streamId) => {
    const st = streamOf(streamId);
    const cls = st ? classes.find((c) => c.id === st.school_class_id) : null;
    return cls ? cls.name : "";
  };
  const today = new Date().toISOString().slice(0, 10);
  const active = students.filter((s) => s.is_active);

  function exportLearners() {
    const rows = [
      ["Admission No", "Full Name", "Sex", "Date of Birth", "Class", "Stream", "Boarding Status", "Enrollment Date", "Learner ID (LIN)"],
      ...active.map((s) => [
        s.admission_number,
        s.full_name,
        s.sex,
        s.date_of_birth,
        classNameOf(s.stream_id),
        streamOf(s.stream_id) ? streamOf(s.stream_id).name : "",
        s.boarding_status,
        s.enrollment_date,
        "",
      ]),
    ];
    downloadCsv(`learners-${today}.csv`, rows);
  }

  function exportStaff() {
    const rows = [
      ["Full Name", "Role", "Phone", "Email", "Active"],
      ...staff.map((m) => [m.full_name, m.role, m.phone_number, m.email, m.is_active ? "Yes" : "No"]),
    ];
    downloadCsv(`staff-${today}.csv`, rows);
  }

  function exportPle() {
    const cls = classes.find((c) => String(c.id) === String(pleClassId));
    const list = active
      .filter((s) => {
        const st = streamOf(s.stream_id);
        return st && String(st.school_class_id) === String(pleClassId);
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
    const rows = [
      ["No.", "Admission No", "Full Name", "Sex", "Date of Birth", "Stream", "UNEB Index No"],
      ...list.map((s, i) => [i + 1, s.admission_number, s.full_name, s.sex, s.date_of_birth, streamOf(s.stream_id).name, ""]),
    ];
    downloadCsv(`ple-candidates-${cls ? cls.name.replace(/\s+/g, "") : "class"}-${today}.csv`, rows);
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-1">Exports</h1>
      <p className="text-muted text-sm mb-4">
        Spreadsheets for the Ministry's EMIS portal and for UNEB. They contain children's personal details, so keep the
        files private.
      </p>

      {error && <div className="mb-4 rounded-xl bg-amber-light text-amber text-sm px-3 py-2">{error}</div>}

      {loading ? (
        <p className="text-muted text-sm">Loading...</p>
      ) : (
        <>
          <Card
            title="EMIS learner list"
            note={`${active.length} active learner${active.length !== 1 ? "s" : ""}. The Learner ID (LIN) column is blank for you to fill in.`}
          >
            <button onClick={exportLearners} disabled={active.length === 0} className={btn}>
              Download learner list
            </button>
          </Card>

          <Card title="EMIS staff list" note={`${staff.length} staff member${staff.length !== 1 ? "s" : ""}.`}>
            <button onClick={exportStaff} disabled={staff.length === 0} className={btn}>
              Download staff list
            </button>
          </Card>

          <Card
            title="PLE candidates (UNEB)"
            note="Choose your Primary 7 class. The UNEB index number column is blank for you to fill in."
          >
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={pleClassId}
                onChange={(e) => setPleClassId(e.target.value)}
                className="w-full sm:w-64 rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm bg-white"
              >
                <option value="">Choose class</option>
                {sortedClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button onClick={exportPle} disabled={!pleClassId} className={btn}>
                Download candidates
              </button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
