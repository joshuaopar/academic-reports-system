import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

function Card({ children }) {
  return (
    <div className="bg-surface rounded-2xl shadow-card p-6 max-w-md w-full">
      {children}
    </div>
  );
}

export default function PublicLeaveRequest() {
  const [admissionNumber, setAdmissionNumber] = useState("");
  const [student, setStudent] = useState(null);
  const [lookupError, setLookupError] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState(null);

  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function lookupStudent(e) {
    e.preventDefault();
    setLookupError("");
    setStudent(null);
    setLookupLoading(true);
    try {
      const res = await fetch(
        `${API_URL}/leave-requests/lookup-student?admission_number=${encodeURIComponent(admissionNumber)}`
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Student not found");
      }
      const data = await res.json();
      setStudent(data);
    } catch (err) {
      setLookupError(err.message);
    } finally {
      setLookupLoading(false);
    }
  }

  async function submitRequest(e) {
    e.preventDefault();
    setSubmitError("");
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("student_id", student.id);
      formData.append("start_date", startDate);
      formData.append("end_date", endDate);
      if (reason) formData.append("reason", reason);
      if (file) formData.append("file", file);

      const res = await fetch(`${API_URL}/leave-requests`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Something went wrong");
      }
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas px-4">
        <Card>
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-full bg-green-50 text-green-600 mx-auto mb-4 flex items-center justify-center text-xl">
              ✓
            </div>
            <h1 className="text-lg font-semibold text-ink mb-1">Request Submitted</h1>
            <p className="text-muted text-sm">
              Your leave request for {student.full_name} has been sent to the school office for review.
              You'll be notified once it's approved.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas px-4 py-10">
      <Card>
        <h1 className="text-lg font-semibold text-ink mb-1">Leave Request</h1>
        <p className="text-muted text-sm mb-5">
          Submit a leave request or upload a doctor's note for your child.
        </p>

        {!student && (
          <form onSubmit={lookupStudent} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-ink mb-1">
                Student Admission Number
              </label>
              <input
                type="text"
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                placeholder="e.g. P26-0001"
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-school focus:border-transparent"
                required
              />
            </div>
            {lookupError && (
              <div className="bg-red-50 text-red-600 text-sm rounded-xl px-3 py-2">
                {lookupError}
              </div>
            )}
            <button
              type="submit"
              disabled={lookupLoading}
              className="w-full bg-school hover:bg-school-dark text-white rounded-xl py-2.5 text-sm font-medium transition disabled:opacity-50"
            >
              {lookupLoading ? "Looking up..." : "Find Student"}
            </button>
          </form>
        )}

        {student && (
          <form onSubmit={submitRequest} className="space-y-3">
            <div className="bg-school-light rounded-xl px-3 py-2.5 flex flex-wrap gap-y-2 items-center justify-between">
              <div>
                <p className="text-sm font-medium text-ink">{student.full_name}</p>
                <p className="text-xs text-muted">{student.class_name} - {student.stream_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setStudent(null)}
                className="text-xs text-school hover:text-school-dark font-medium"
              >
                Change
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">From</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">To</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-ink mb-1">Reason (optional)</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="e.g. Flu, family travel..."
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink mb-1">
                Doctor's Note / Attachment (optional)
              </label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={(e) => setFile(e.target.files[0] || null)}
                className="w-full text-sm text-muted"
              />
            </div>

            {submitError && (
              <div className="bg-red-50 text-red-600 text-sm rounded-xl px-3 py-2">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-school hover:bg-school-dark text-white rounded-xl py-2.5 text-sm font-medium transition disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </form>
        )}
      </Card>
    </div>
  );
}
