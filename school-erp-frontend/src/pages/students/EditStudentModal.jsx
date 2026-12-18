import { shrinkPhoto } from "../../utils/shrinkPhoto";
import { useState } from "react";
import { api } from "../../api/client";

const BIO = [
  "place_of_birth", "nationality", "religion", "home_address",
  "previous_school", "last_class_completed", "lin", "special_needs", "medical_notes", "house",
];
const TEXT_FIELDS = [
  ["place_of_birth", "Place of birth"],
  ["nationality", "Nationality"],
  ["religion", "Religion"],
  ["home_address", "Home address / district"],
  ["previous_school", "Previous school"],
  ["last_class_completed", "Last class completed"],
  ["lin", "LIN (learner number)"],
  ["special_needs", "Special needs"],
  ["house", "House (e.g. Red, Blue)"],
];
const input = "mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base sm:text-sm text-ink bg-white";

export default function EditStudentModal({ student, classes, streams, onClose, onSaved }) {
  const current = streams.find((st) => st.id === student.stream_id);
  const [photoUrl, setPhotoUrl] = useState(student.photo_url || "");
  const [photoMsg, setPhotoMsg] = useState("");
  const [classId, setClassId] = useState(current ? String(current.school_class_id) : "");
  const [form, setForm] = useState({
    full_name: student.full_name || "",
    stream_id: String(student.stream_id || ""),
    boarding_status: student.boarding_status || "day",
    date_of_birth: student.date_of_birth || "",
    sex: student.sex || "",
    ...Object.fromEntries(BIO.map((k) => [k, student[k] || ""])),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const body = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v === "" ? null : v])
      );
      body.full_name = form.full_name.trim();
      body.stream_id = Number(form.stream_id);
      body.boarding_status =
        streams.find((st) => st.id === Number(form.stream_id))?.name === "B" ? "boarder" : "day";
      await api.patch(`/students/${student.id}`, body);
      onSaved();
    } catch (err) {
      setError(err.message || "Could not save");
      setSaving(false);
    }
  }

  async function changePhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoMsg("Uploading...");
    try {
      const fd = new FormData();
      fd.append("file", await shrinkPhoto(file), "photo.jpg");
      const res = await fetch(`${import.meta.env.VITE_API_URL}/students/${student.id}/photo`, {
        method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }, body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || "The photo could not be uploaded");
      setPhotoUrl(data.photo_url);
      setPhotoMsg("Photo saved.");
    } catch (err) {
      setPhotoMsg(err.message || "The photo could not be uploaded");
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <form onSubmit={save} className="bg-surface rounded-3xl shadow-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-3">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-lg font-semibold text-ink">Edit student</h2>
            <p className="text-xs text-muted">Admission No. {student.admission_number} (cannot be changed)</p>
          </div>
          <button type="button" onClick={onClose} className="text-sm text-muted hover:text-ink">Close</button>
        </div>

        {error && <div className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>}

        <div className="flex items-center gap-3">
          <span className="w-16 h-16 rounded-full bg-gray-100 overflow-hidden grid place-items-center text-xs text-muted shrink-0">
            {photoUrl ? <img src={`${import.meta.env.VITE_API_URL}${photoUrl}`} alt="" className="w-full h-full object-cover" /> : "No photo"}
          </span>
          <label className="text-xs text-muted">Photo
            <input type="file" accept="image/*" onChange={changePhoto} className="block mt-1 text-sm text-ink" />
            {photoMsg && <span className="block mt-1 text-xs text-ink">{photoMsg}</span>}
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-muted sm:col-span-2">Full name
            <input value={form.full_name} onChange={set("full_name")} required className={input} />
          </label>
          <label className="text-xs text-muted">Class
            <select value={classId} required className={input}
              onChange={(e) => { setClassId(e.target.value); setForm({ ...form, stream_id: "" }); }}>
              <option value="">Class</option>
              {[...classes].sort((a, b) => a.level_order - b.level_order).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">Stream
            <select value={form.stream_id} onChange={set("stream_id")} disabled={!classId} required className={input}>
              <option value="">Stream</option>
              {streams.filter((st) => String(st.school_class_id) === String(classId)).map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">Sex
            <select value={form.sex} onChange={set("sex")} className={input}>
              <option value="">Select</option>
              <option value="M">Male</option>
              <option value="F">Female</option>
            </select>
          </label>
          <label className="text-xs text-muted">Date of birth
            <input type="date" value={form.date_of_birth} onChange={set("date_of_birth")} className={input} />
          </label>
          {TEXT_FIELDS.map(([k, label]) => (
            <label key={k} className="text-xs text-muted">{label}
              <input value={form[k]} onChange={set(k)} className={input} />
            </label>
          ))}
          <label className="text-xs text-muted sm:col-span-2">Medical notes / allergies
            <textarea rows={2} value={form.medical_notes} onChange={set("medical_notes")} className={input} />
          </label>
        </div>

        <div className="flex gap-3 pt-1">
          <button type="submit" disabled={saving}
            className="bg-school hover:bg-school-dark text-white rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-50">
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button type="button" onClick={onClose} className="rounded-xl px-5 py-2.5 text-sm text-muted hover:text-ink">Cancel</button>
        </div>
      </form>
    </div>
  );
}
