import { shrinkPhoto } from "../../utils/shrinkPhoto";
import EditStudentModal from "./EditStudentModal";
import { useEffect, useState } from "react";
import { api } from "../../api/client";

function ChevronIcon({ open }) {
  return (
    <svg
      className={`w-4 h-4 text-muted transition-transform ${open ? "rotate-90" : ""}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="w-4 h-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0a7.5 7.5 0 10-10.6 0 7.5 7.5 0 0010.6 0z" />
    </svg>
  );
}

function Avatar({ student }) {
  const src = student.photo_url ? `${import.meta.env.VITE_API_URL}${student.photo_url}` : null;
  if (src) {
    return <img src={src} alt="" className="inline-block w-8 h-8 rounded-full object-cover align-middle mr-2" />;
  }
  const initial = (student.full_name || "?").trim().charAt(0).toUpperCase();
  return (
    <span className="inline-flex w-8 h-8 rounded-full bg-school/10 text-school text-xs font-semibold items-center justify-center align-middle mr-2">
      {initial}
    </span>
  );
}

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [streams, setStreams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [openStreams, setOpenStreams] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [showLeft, setShowLeft] = useState(false);
  const [editing, setEditing] = useState(null);

  const [form, setForm] = useState({ full_name: "", stream_id: "", date_of_birth: "", sex: "", boarding_status: "day", place_of_birth: "", nationality: "Ugandan", religion: "", home_address: "", previous_school: "", last_class_completed: "", lin: "", medical_notes: "", special_needs: "", house: "" });
  const [formClassId, setFormClassId] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [studentsData, streamsData, classesData] = await Promise.all([
        api.get("/students"),
        api.get("/academic/streams"),
        api.get("/academic/classes"),
      ]);
      setStudents(studentsData);
      setStreams(streamsData);
      setClasses(classesData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function handlePhotoChange(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const cleaned = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v === "" ? null : v])
      );
      const created = await api.post("/students", {
        ...cleaned,
        stream_id: Number(form.stream_id),
        boarding_status:
          streams.find((st) => st.id === Number(form.stream_id))?.name === "B" ? "boarder" : "day",
      });
      let photoNote = "";
      if (photoFile && created && created.id) {
        try {
          const fd = new FormData();
          fd.append("file", await shrinkPhoto(photoFile), "photo.jpg");
          const res = await fetch(`${import.meta.env.VITE_API_URL}/students/${created.id}/photo`, {
            method: "POST",
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            body: fd,
          });
          if (!res.ok) {
            let d = "photo could not be uploaded";
            try {
              const j = await res.json();
              d = j.detail || d;
            } catch {
              // not JSON
            }
            photoNote = ` (${d})`;
          }
        } catch {
          photoNote = " (photo could not be uploaded)";
        }
      }
      setMessage(`${form.full_name} added with Admission No. ${created.admission_number}.${photoNote}`);
      setOpenStreams((prev) => ({ ...prev, [Number(form.stream_id)]: true }));
      setForm({ full_name: "", stream_id: "", date_of_birth: "", sex: "", boarding_status: "day", place_of_birth: "", nationality: "Ugandan", religion: "", home_address: "", previous_school: "", last_class_completed: "", lin: "", medical_notes: "", special_needs: "", house: "" });
      setFormClassId("");
      setPhotoFile(null);
      setPhotoPreview("");
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function markAsLeft(studentId, fullName) {
    setError("");
    setMessage("");
    try {
      await api.patch(`/students/${studentId}`, { is_active: false });
      setMessage(`${fullName} marked as left.`);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function reactivate(studentId, fullName) {
    setError("");
    setMessage("");
    try {
      await api.patch(`/students/${studentId}`, { is_active: true });
      setMessage(`${fullName} re-activated.`);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  function classNameFor(id) {
    return classes.find((c) => c.id === id)?.name || `Class #${id}`;
  }

  function toggleStream(streamId) {
    setOpenStreams((prev) => ({ ...prev, [streamId]: !prev[streamId] }));
  }

  const query = searchTerm.trim().toLowerCase();
  const isSearching = query.length > 0;

  const matchesQuery = (s) =>
    s.full_name.toLowerCase().includes(query) ||
    s.admission_number.toLowerCase().includes(query);

  const activeStudents = students.filter((s) => s.is_active);
  const leftStudents = students.filter((s) => !s.is_active);

  const sortedStreams = [...streams].sort((a, b) => {
    const clsA = classes.find((c) => c.id === a.school_class_id);
    const clsB = classes.find((c) => c.id === b.school_class_id);
    const levelA = clsA ? clsA.level_order : 999;
    const levelB = clsB ? clsB.level_order : 999;
    if (levelA !== levelB) return levelA - levelB;
    return a.name.localeCompare(b.name);
  });

  const studentsByStream = sortedStreams
    .map((stream) => ({
      stream,
      students: activeStudents
        .filter((s) => s.stream_id === stream.id)
        .filter((s) => (isSearching ? matchesQuery(s) : true)),
    }))
    .filter((g) => (isSearching ? g.students.length > 0 : true));

  const knownStreamIds = new Set(streams.map((s) => s.id));
  const orphanStudents = activeStudents
    .filter((s) => !knownStreamIds.has(s.stream_id))
    .filter((s) => (isSearching ? matchesQuery(s) : true));

  const filteredLeftStudents = leftStudents.filter((s) =>
    isSearching ? matchesQuery(s) : true
  );

  const noResults =
    isSearching &&
    studentsByStream.length === 0 &&
    orphanStudents.length === 0 &&
    filteredLeftStudents.length === 0;

  function streamLabelFor(streamId) {
    const stream = streams.find((s) => s.id === streamId);
    if (!stream) return "Unknown stream";
    return `${classNameFor(stream.school_class_id)} - ${stream.name}`;
  }

  return (
    <div className="p-4 sm:p-8 max-w-3xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Students</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      {editing && (
        <EditStudentModal
          student={editing}
          classes={classes}
          streams={sortedStreams}
          onClose={() => setEditing(null)}
          onSaved={() => window.location.reload()}
        />
      )}

      <form onSubmit={handleSubmit} className="bg-surface rounded-3xl shadow-card p-4 sm:p-5 mb-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="w-full rounded-xl border border-dashed border-gray-300 bg-gray-50 px-3 py-2.5 text-base sm:text-sm text-muted">
            Admission No. is assigned automatically
          </div>
          <input
            placeholder="Full Name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm"
            required
          />
          <select
            value={formClassId}
            onChange={(e) => {
              setFormClassId(e.target.value);
              setForm({ ...form, stream_id: "" });
            }}
            className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm bg-white"
            required
          >
            <option value="">Class</option>
            {[...classes]
              .sort((x, y) => x.level_order - y.level_order)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <select
            value={form.stream_id}
            onChange={(e) => setForm({ ...form, stream_id: e.target.value })}
            disabled={!formClassId}
            className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm bg-white disabled:opacity-50"
            required
          >
            <option value="">{formClassId ? "Stream" : "Choose a class first"}</option>
            {sortedStreams
              .filter((st) => String(st.school_class_id) === String(formClassId))
              .map((st) => (
                <option key={st.id} value={st.id}>
                  {classNameFor(st.school_class_id)} {st.name}
                </option>
              ))}
          </select>
        </div>

        <p className="text-xs font-semibold text-muted uppercase tracking-wide pt-1">Biography</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-muted">Date of birth
            <input type="date" value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm text-ink" />
          </label>
          <label className="text-xs text-muted">Sex
            <select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm bg-white text-ink">
              <option value="">Select</option>
              <option value="M">Male</option>
              <option value="F">Female</option>
            </select>
          </label>
          {[
            ["place_of_birth", "Place of birth"],
            ["nationality", "Nationality"],
            ["religion", "Religion"],
            ["home_address", "Home address / district"],
            ["previous_school", "Previous school"],
            ["last_class_completed", "Last class completed"],
            ["lin", "LIN (learner number, optional)"],
            ["special_needs", "Special needs (optional)"],
            ["house", "House (e.g. Red, Blue)"],
          ].map(([k, label]) => (
            <input key={k} placeholder={label} value={form[k]}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm" />
          ))}
        </div>
        <textarea placeholder="Medical notes / allergies (optional)" value={form.medical_notes}
          onChange={(e) => setForm({ ...form, medical_notes: e.target.value })} rows={2}
          className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm" />

        <div className="flex items-center gap-3">
          {photoPreview ? (
            <img src={photoPreview} alt="Preview" className="w-14 h-14 rounded-full object-cover" />
          ) : (
            <div className="w-14 h-14 rounded-full bg-canvas flex items-center justify-center text-muted text-xs">
              Photo
            </div>
          )}
          <label className="cursor-pointer text-sm font-medium text-school">
            {photoFile ? "Change photo" : "Add photo (optional)"}
            <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto bg-school hover:bg-school-dark text-white rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {saving ? "Saving..." : "Add Student"}
        </button>
      </form>

      <div className="relative mb-4">
        <div className="absolute left-3 top-1/2 -translate-y-1/2">
          <SearchIcon />
        </div>
        <input
          type="text"
          placeholder="Search by name or admission number..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-surface pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber focus:border-transparent transition"
        />
      </div>

      {loading ? (
        <p className="text-muted text-sm">Loading...</p>
      ) : noResults ? (
        <p className="text-muted text-sm">No students match "{searchTerm}".</p>
      ) : (
        <div className="space-y-2">
          {studentsByStream.map(({ stream, students: streamStudents }) => {
            const isOpen = isSearching ? true : !!openStreams[stream.id];
            return (
              <div key={stream.id} className="bg-surface rounded-2xl shadow-card overflow-hidden">
                <button
                  onClick={() => !isSearching && toggleStream(stream.id)}
                  className="w-full flex flex-wrap gap-y-2 items-center justify-between px-4 py-3 text-left hover:bg-canvas/50 transition"
                >
                  <div className="flex items-center gap-2">
                    {!isSearching && <ChevronIcon open={isOpen} />}
                    <span className="font-display text-sm font-semibold text-ink">
                      {classNameFor(stream.school_class_id)} - {stream.name}
                    </span>
                  </div>
                  <span className="text-muted text-xs">
                    {streamStudents.length} student{streamStudents.length !== 1 ? "s" : ""}
                  </span>
                </button>

                {isOpen && (
                  <div className="divide-y divide-gray-100 border-t border-gray-100">
                    {streamStudents.map((s) => (
                      <div key={s.id} className="px-4 py-3 pl-11 flex justify-between items-center text-sm">
                        <div>
                          <Avatar student={s} /><span className="text-ink font-medium">{s.full_name}</span>
                          <span className="text-muted ml-2">{s.admission_number}</span>
                        </div>
                        <div className="flex items-center gap-3"><button onClick={() => setEditing(s)} className="text-xs text-school hover:text-school-dark font-medium">Edit</button><a href={`/print/report/${s.id}`} target="_blank" rel="noreferrer" className="text-xs text-ink font-medium">Report</a><button
                          onClick={() => markAsLeft(s.id, s.full_name)}
                          className="text-xs text-red-600 hover:text-red-700 font-medium"
                        >
                          Mark as Left
                        </button></div>
                      </div>
                    ))}
                    {streamStudents.length === 0 && !isSearching && (
                      <p className="px-4 py-3 pl-11 text-sm text-muted">No students in this stream yet.</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {orphanStudents.length > 0 && (
            <div className="bg-surface rounded-2xl shadow-card overflow-hidden">
              <button
                onClick={() => !isSearching && toggleStream("orphan")}
                className="w-full flex flex-wrap gap-y-2 items-center justify-between px-4 py-3 text-left hover:bg-canvas/50 transition"
              >
                <div className="flex items-center gap-2">
                  {!isSearching && <ChevronIcon open={!!openStreams["orphan"]} />}
                  <span className="font-display text-sm font-semibold text-ink">
                    Unassigned / Unknown Stream
                  </span>
                </div>
                <span className="text-muted text-xs">
                  {orphanStudents.length} student{orphanStudents.length !== 1 ? "s" : ""}
                </span>
              </button>
              {(isSearching || openStreams["orphan"]) && (
                <div className="divide-y divide-gray-100 border-t border-gray-100">
                  {orphanStudents.map((s) => (
                    <div key={s.id} className="px-4 py-3 pl-11 flex justify-between items-center text-sm">
                      <div>
                        <Avatar student={s} /><span className="text-ink font-medium">{s.full_name}</span>
                        <span className="text-muted ml-2">{s.admission_number}</span>
                      </div>
                      <div className="flex items-center gap-3"><button onClick={() => setEditing(s)} className="text-xs text-school hover:text-school-dark font-medium">Edit</button><a href={`/print/report/${s.id}`} target="_blank" rel="noreferrer" className="text-xs text-ink font-medium">Report</a><button
                        onClick={() => markAsLeft(s.id, s.full_name)}
                        className="text-xs text-red-600 hover:text-red-700 font-medium"
                      >
                        Mark as Left
                      </button></div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!isSearching &&
            studentsByStream.every((g) => g.students.length === 0) &&
            orphanStudents.length === 0 && <p className="text-muted text-sm">No students yet.</p>}

          {(filteredLeftStudents.length > 0 || isSearching) && filteredLeftStudents.length > 0 && (
            <div className="bg-surface rounded-2xl shadow-card overflow-hidden border-t-2 border-red-200">
              <button
                onClick={() => !isSearching && setShowLeft((v) => !v)}
                className="w-full flex flex-wrap gap-y-2 items-center justify-between px-4 py-3 text-left hover:bg-canvas/50 transition"
              >
                <div className="flex items-center gap-2">
                  {!isSearching && <ChevronIcon open={isSearching || showLeft} />}
                  <span className="font-display text-sm font-semibold text-ink">
                    Left / Inactive Students
                  </span>
                </div>
                <span className="text-muted text-xs">
                  {filteredLeftStudents.length} student{filteredLeftStudents.length !== 1 ? "s" : ""}
                </span>
              </button>
              {(isSearching || showLeft) && (
                <div className="divide-y divide-gray-100 border-t border-gray-100">
                  {filteredLeftStudents.map((s) => (
                    <div key={s.id} className="px-4 py-3 pl-11 flex justify-between items-center text-sm">
                      <div>
                        <Avatar student={s} /><span className="text-ink font-medium">{s.full_name}</span>
                        <span className="text-muted ml-2">{s.admission_number}</span>
                        <span className="text-muted ml-2 text-xs">({streamLabelFor(s.stream_id)})</span>
                      </div>
                      <button
                        onClick={() => reactivate(s.id, s.full_name)}
                        className="text-xs text-school hover:text-school-dark font-medium"
                      >
                        Re-activate
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
