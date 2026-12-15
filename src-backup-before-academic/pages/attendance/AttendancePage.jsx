import { useEffect, useState } from "react";
import { api } from "../../api/client";

function Card({ title, children }) {
  return (
    <div className="bg-surface rounded-2xl shadow-card p-5 mb-6">
      <h2 className="text-sm font-semibold text-ink mb-3">{title}</h2>
      {children}
    </div>
  );
}

const STATUS_CYCLE = ["present", "absent", "late"];
const STATUS_COLORS = {
  present: "bg-green-50 text-green-700 border-green-100",
  absent: "bg-red-50 text-red-700 border-red-100",
  late: "bg-amber-50 text-amber-700 border-amber-100",
  excused: "bg-blue-50 text-blue-700 border-blue-100",
};
const STATUS_LABELS = {
  present: "Present",
  absent: "Absent",
  late: "Tardy",
  excused: "Excused",
};

const LEAVE_STATUS_COLORS = {
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-green-50 text-green-700",
  rejected: "bg-red-50 text-red-700",
};

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function AttendancePage() {
  const [streams, setStreams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [selectedStreamId, setSelectedStreamId] = useState("");
  const [selectedTermId, setSelectedTermId] = useState("");
  const [date, setDate] = useState(todayStr());
  const [entries, setEntries] = useState({});
  const [reasons, setReasons] = useState({});

  const [viewDate, setViewDate] = useState(todayStr());
  const [records, setRecords] = useState([]);

  const [historyStudentId, setHistoryStudentId] = useState("");
  const [historyTermId, setHistoryTermId] = useState("");
  const [historyRecords, setHistoryRecords] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [leaveStudentId, setLeaveStudentId] = useState("");
  const [leaveStart, setLeaveStart] = useState(todayStr());
  const [leaveEnd, setLeaveEnd] = useState(todayStr());
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveMessage, setLeaveMessage] = useState("");
  const [leaveApprovalTermId, setLeaveApprovalTermId] = useState("");

  const [flags, setFlags] = useState(null);
  const [flagsTermId, setFlagsTermId] = useState("");
  const [rateThreshold, setRateThreshold] = useState(80);
  const [consecutiveThreshold, setConsecutiveThreshold] = useState(3);
  const [flagsLoading, setFlagsLoading] = useState(false);

  const [reportStudentId, setReportStudentId] = useState("");
  const [reportMonth, setReportMonth] = useState(new Date().getMonth() + 1);
  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  async function loadAll() {
    setError("");
    try {
      const [st, c, t, s] = await Promise.all([
        api.get("/academic/streams"),
        api.get("/academic/classes"),
        api.get("/academic/terms"),
        api.get("/students"),
      ]);
      setStreams(st);
      setClasses(c);
      setTerms(t);
      setAllStudents(s);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadRecordsForDate(d) {
    try {
      const data = await api.get(`/attendance?date=${d}`);
      setRecords(data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadLeaveRequests() {
    try {
      const data = await api.get("/leave-requests");
      data.sort((a, b) => (a.submitted_at < b.submitted_at ? 1 : -1));
      setLeaveRequests(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
    loadLeaveRequests();
  }, []);

  useEffect(() => {
    loadRecordsForDate(viewDate);
  }, [viewDate]);

  const streamStudents = allStudents.filter(
    (s) => String(s.stream_id) === String(selectedStreamId) && s.is_active
  );

  function classNameFor(id) {
    return classes.find((c) => c.id === id)?.name || id;
  }
  function streamLabel(s) {
    return `${classNameFor(s.school_class_id)} - ${s.name}`;
  }
  function studentNameFor(id) {
    return allStudents.find((s) => s.id === id)?.full_name || `Student #${id}`;
  }
  function termNameFor(id) {
    return terms.find((t) => t.id === id)?.name || id;
  }
  function studentStreamLabel(studentId) {
    const student = allStudents.find((s) => s.id === studentId);
    if (!student) return "";
    const stream = streams.find((s) => s.id === student.stream_id);
    return stream ? streamLabel(stream) : "";
  }
  function photoUrlFor(student) {
    return student.photo_url ? `${import.meta.env.VITE_API_URL}${student.photo_url}` : null;
  }

  // One-tap cycle: tap 1 -> absent, tap 2 -> late (tardy), tap 3 -> back to present
  function cycleStatus(studentId) {
    const current = entries[studentId] || "present";
    const currentIndex = STATUS_CYCLE.indexOf(current);
    const next = STATUS_CYCLE[(currentIndex + 1) % STATUS_CYCLE.length];
    setEntries((prev) => ({ ...prev, [studentId]: next }));
    if (next !== "absent") {
      setReasons((prev) => {
        const copy = { ...prev };
        delete copy[studentId];
        return copy;
      });
    }
  }

  function setReason(studentId, reason) {
    setReasons((prev) => ({ ...prev, [studentId]: reason }));
  }

  async function submitAttendance(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    const entryList = streamStudents.map((s) => {
      const status = entries[s.id] || "present";
      return {
        student_id: s.id,
        status,
        reason: status === "absent" ? reasons[s.id] || undefined : undefined,
      };
    });

    if (!selectedTermId) {
      setError("Please select a term.");
      return;
    }

    try {
      await api.post("/attendance/mark", {
        term_id: Number(selectedTermId),
        date,
        entries: entryList,
      });
      setMessage(`Attendance saved for ${entryList.length} student(s).`);
      if (date === viewDate) loadRecordsForDate(viewDate);
      if (historyStudentId && entryList.some((e) => String(e.student_id) === historyStudentId)) {
        loadHistory();
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadHistory() {
    if (!historyStudentId) return;
    setHistoryLoading(true);
    setError("");
    try {
      let url = `/attendance?student_id=${historyStudentId}`;
      if (historyTermId) url += `&term_id=${historyTermId}`;
      const data = await api.get(url);
      data.sort((a, b) => (a.date < b.date ? 1 : -1));
      setHistoryRecords(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    if (historyStudentId) loadHistory();
    else setHistoryRecords(null);
  }, [historyStudentId, historyTermId]);

  const historySummary = historyRecords
    ? historyRecords.reduce((acc, r) => {
        acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      }, {})
    : null;
  const historyTotal = historyRecords ? historyRecords.length : 0;
  const presentLikeCount = historySummary
    ? (historySummary.present || 0) + (historySummary.late || 0)
    : 0;
  const attendanceRate =
    historyTotal > 0 ? Math.round((presentLikeCount / historyTotal) * 100) : null;

  async function submitLeaveRequest(e) {
    e.preventDefault();
    setError("");
    setLeaveMessage("");
    if (!leaveStudentId) {
      setError("Please select a student for the leave request.");
      return;
    }
    try {
      const student = allStudents.find((s) => s.id === Number(leaveStudentId));
      const guardianId = student?.guardians?.[0]?.id;
      await api.post("/leave-requests", {
        student_id: Number(leaveStudentId),
        guardian_id: guardianId,
        start_date: leaveStart,
        end_date: leaveEnd,
        reason: leaveReason || undefined,
      });
      setLeaveMessage("Leave request submitted.");
      setLeaveReason("");
      loadLeaveRequests();
    } catch (err) {
      setError(err.message);
    }
  }

  async function reviewLeave(id, approve) {
    setError("");
    if (approve && !leaveApprovalTermId) {
      setError("Select a term before approving leave requests.");
      return;
    }
    try {
      await api.post(`/leave-requests/${id}/review`, {
        approve,
        term_id: approve ? Number(leaveApprovalTermId) : undefined,
      });
      loadLeaveRequests();
      loadRecordsForDate(viewDate);
      if (historyStudentId) loadHistory();
    } catch (err) {
      setError(err.message);
    }
  }

  const pendingLeaveRequests = leaveRequests.filter((r) => r.status === "pending");

  async function loadFlags() {
    setError("");
    if (!flagsTermId) {
      setError("Select a term to check attendance flags.");
      return;
    }
    setFlagsLoading(true);
    try {
      const data = await api.get(
        `/attendance/flags?term_id=${flagsTermId}&rate_threshold=${rateThreshold}&consecutive_threshold=${consecutiveThreshold}`
      );
      setFlags(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setFlagsLoading(false);
    }
  }

  async function loadMonthlyReport() {
    setError("");
    if (!reportStudentId) {
      setError("Select a student for the monthly report.");
      return;
    }
    setReportLoading(true);
    try {
      const data = await api.get(
        `/attendance/report/${reportStudentId}?year=${reportYear}&month=${reportMonth}`
      );
      setReportData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setReportLoading(false);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-4xl">
      <h1 className="text-xl font-semibold text-ink mb-4">Attendance</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{message}</div>
      )}

      <Card title="Mark Attendance">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          <select
            value={selectedStreamId}
            onChange={(e) => setSelectedStreamId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="">Stream</option>
            {streams.map((s) => (
              <option key={s.id} value={s.id}>{streamLabel(s)}</option>
            ))}
          </select>
          <select
            value={selectedTermId}
            onChange={(e) => setSelectedTermId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="">Term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        </div>

        {selectedStreamId && streamStudents.length === 0 && (
          <p className="text-muted text-sm mb-4">No active students in this stream.</p>
        )}

        {streamStudents.length > 0 && (
          <form onSubmit={submitAttendance}>
            <div className="flex flex-wrap gap-y-2 items-center justify-between mb-3">
              <p className="text-xs text-muted">Tap a student to cycle: Present → Absent → Tardy</p>
              <button
                type="button"
                onClick={() =>
                  setEntries((prev) => {
                    const next = { ...prev };
                    streamStudents.forEach((s) => {
                      next[s.id] = "present";
                    });
                    return next;
                  })
                }
                className="text-xs bg-school-light text-school px-3 py-1.5 rounded-full font-medium hover:bg-school hover:text-white transition"
              >
                Mark All Present
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              {streamStudents.map((s) => {
                const status = entries[s.id] || "present";
                const photo = photoUrlFor(s);
                return (
                  <div key={s.id} className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => cycleStatus(s.id)}
                      className={`flex flex-col items-center rounded-2xl border-2 px-3 py-4 transition active:scale-95 ${STATUS_COLORS[status]}`}
                    >
                      {photo ? (
                        <img
                          src={photo}
                          alt={s.full_name}
                          className="w-14 h-14 rounded-full object-cover mb-2 border-2 border-white shadow-sm"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-white/60 flex items-center justify-center text-lg font-semibold mb-2">
                          {s.full_name.charAt(0)}
                        </div>
                      )}
                      <span className="text-xs font-medium text-ink text-center leading-tight mb-1">
                        {s.full_name}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wide">
                        {STATUS_LABELS[status]}
                      </span>
                    </button>
                    {status === "absent" && (
                      <select
                        value={reasons[s.id] || ""}
                        onChange={(e) => setReason(s.id, e.target.value)}
                        className="mt-1 rounded-lg border border-gray-200 px-2 py-1 text-xs text-muted"
                      >
                        <option value="">Reason (optional)</option>
                        <option value="sick">Sick</option>
                        <option value="unexcused">Unexcused</option>
                        <option value="family">Family</option>
                        <option value="other">Other</option>
                      </select>
                    )}
                  </div>
                );
              })}
            </div>

            <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium">
              Save Attendance
            </button>
          </form>
        )}
      </Card>

      <Card title="Daily Records">
        <div className="mb-3">
          <input
            type="date"
            value={viewDate}
            onChange={(e) => setViewDate(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1 text-sm">
          {records.map((r) => (
            <div key={r.id} className="flex justify-between px-2 py-1">
              <span>
                {studentNameFor(r.student_id)}
                {r.reason && <span className="text-muted text-xs ml-2 capitalize">({r.reason})</span>}
              </span>
              <span className={`text-xs px-2 py-1 rounded-full font-medium capitalize border ${STATUS_COLORS[r.status]}`}>
                {STATUS_LABELS[r.status] || r.status}
              </span>
            </div>
          ))}
          {records.length === 0 && (
            <p className="text-muted text-sm">No attendance records for this date.</p>
          )}
        </div>
      </Card>

      <Card title="Leave Requests">
        <form onSubmit={submitLeaveRequest} className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <select
            value={leaveStudentId}
            onChange={(e) => setLeaveStudentId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm col-span-2"
          >
            <option value="">Select a student</option>
            {allStudents.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
          <input
            type="date"
            value={leaveStart}
            onChange={(e) => setLeaveStart(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={leaveEnd}
            onChange={(e) => setLeaveEnd(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Reason (optional)"
            value={leaveReason}
            onChange={(e) => setLeaveReason(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm col-span-2"
          />
          <button className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium col-span-2">
            Submit Leave Request
          </button>
        </form>
        {leaveMessage && (
          <p className="text-green-700 text-sm mb-3">{leaveMessage}</p>
        )}

        <div className="flex flex-wrap gap-y-2 items-center justify-between mb-2">
          <p className="text-xs text-muted font-medium">Pending approval ({pendingLeaveRequests.length})</p>
          <select
            value={leaveApprovalTermId}
            onChange={(e) => setLeaveApprovalTermId(e.target.value)}
            className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
          >
            <option value="">Term for approval</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          {pendingLeaveRequests.map((r) => (
            <div key={r.id} className="flex flex-wrap gap-y-2 items-center justify-between px-2 py-2 border border-gray-100 rounded-lg">
              <div>
                <p className="text-sm text-ink font-medium">{studentNameFor(r.student_id)}</p>
                <p className="text-xs text-muted">
                  {r.start_date} → {r.end_date}
                  {r.reason && <span> · {r.reason}</span>}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => reviewLeave(r.id, true)}
                  className="text-xs bg-green-50 text-green-700 px-3 py-1 rounded-full font-medium"
                >
                  Approve
                </button>
                <button
                  onClick={() => reviewLeave(r.id, false)}
                  className="text-xs bg-red-50 text-red-700 px-3 py-1 rounded-full font-medium"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
          {pendingLeaveRequests.length === 0 && (
            <p className="text-muted text-sm">No pending leave requests.</p>
          )}
        </div>

        {leaveRequests.filter((r) => r.status !== "pending").length > 0 && (
          <div className="mt-4 pt-3 border-t border-gray-100 space-y-1">
            <p className="text-xs text-muted font-medium mb-1">History</p>
            {leaveRequests.filter((r) => r.status !== "pending").map((r) => (
              <div key={r.id} className="flex justify-between px-2 py-1 text-sm">
                <span className="text-ink">
                  {studentNameFor(r.student_id)} <span className="text-muted">· {r.start_date} → {r.end_date}</span>
                </span>
                <span className={`text-xs px-2 py-1 rounded-full font-medium capitalize ${LEAVE_STATUS_COLORS[r.status]}`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Attendance Flags">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          <select
            value={flagsTermId}
            onChange={(e) => setFlagsTermId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="">Term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <input
            type="number"
            value={rateThreshold}
            onChange={(e) => setRateThreshold(e.target.value)}
            placeholder="Rate % threshold"
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            value={consecutiveThreshold}
            onChange={(e) => setConsecutiveThreshold(e.target.value)}
            placeholder="Consecutive days"
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        </div>
        <button
          onClick={loadFlags}
          className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium mb-4"
        >
          {flagsLoading ? "Checking..." : "Check Flags"}
        </button>

        {flags && flags.length === 0 && (
          <p className="text-muted text-sm">No students flagged for this term.</p>
        )}

        {flags && flags.length > 0 && (
          <div className="space-y-2">
            {flags.map((f) => (
              <div key={f.student_id} className="px-3 py-2 rounded-lg bg-red-50">
                <p className="text-sm text-ink font-medium">{f.student_name}</p>
                <p className="text-xs text-red-700">{f.reasons.join(" · ")}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Monthly Attendance Report">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          <select
            value={reportStudentId}
            onChange={(e) => setReportStudentId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm col-span-1"
          >
            <option value="">Select a student</option>
            {allStudents.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
          <select
            value={reportMonth}
            onChange={(e) => setReportMonth(Number(e.target.value))}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2000, m - 1).toLocaleString("default", { month: "long" })}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={reportYear}
            onChange={(e) => setReportYear(Number(e.target.value))}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        </div>
        <button
          onClick={loadMonthlyReport}
          className="bg-school hover:bg-school-dark text-white rounded-lg px-4 py-2 text-sm font-medium mb-4"
        >
          {reportLoading ? "Generating..." : "Generate Report"}
        </button>

        {reportData && (
          <div className="rounded-2xl bg-canvas p-4">
            <div className="flex flex-wrap gap-y-2 items-center justify-between mb-3">
              <p className="text-ink font-medium">{reportData.student_name}</p>
              {reportData.attendance_rate !== null && (
                <p className="text-2xl font-semibold text-ink tabular-nums">
                  {reportData.attendance_rate}%
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="bg-green-50 text-green-700 rounded-lg py-2 text-center">
                <p className="font-semibold text-sm">{reportData.present}</p>
                <p className="text-xs">Present</p>
              </div>
              <div className="bg-red-50 text-red-700 rounded-lg py-2 text-center">
                <p className="font-semibold text-sm">{reportData.absent}</p>
                <p className="text-xs">Absent</p>
              </div>
              <div className="bg-amber-50 text-amber-700 rounded-lg py-2 text-center">
                <p className="font-semibold text-sm">{reportData.late}</p>
                <p className="text-xs">Tardy</p>
              </div>
              <div className="bg-blue-50 text-blue-700 rounded-lg py-2 text-center">
                <p className="font-semibold text-sm">{reportData.excused}</p>
                <p className="text-xs">Excused</p>
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card title="Student Attendance History">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <select
            value={historyStudentId}
            onChange={(e) => setHistoryStudentId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="">Select a student</option>
            {allStudents.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
          <select
            value={historyTermId}
            onChange={(e) => setHistoryTermId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            disabled={!historyStudentId}
          >
            <option value="">All terms</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        {!historyStudentId && (
          <p className="text-muted text-sm">Select a student to see their attendance record.</p>
        )}

        {historyStudentId && historyLoading && (
          <p className="text-muted text-sm">Loading...</p>
        )}

        {historyStudentId && !historyLoading && historySummary && (
          <>
            <div className="flex flex-wrap gap-y-2 items-center justify-between mb-3 pb-3 border-b border-gray-100">
              <div>
                <p className="text-ink font-medium">{studentNameFor(Number(historyStudentId))}</p>
                <p className="text-muted text-xs">{studentStreamLabel(Number(historyStudentId))}</p>
              </div>
              {attendanceRate !== null && (
                <div className="text-right">
                  <p className="font-display text-2xl font-semibold text-ink tabular-nums">
                    {attendanceRate}%
                  </p>
                  <p className="text-muted text-xs">attendance rate</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 mb-4 flex-wrap">
              {Object.keys(historySummary).map((status) => (
                <div
                  key={status}
                  className={`rounded-lg py-2 px-3 text-center flex-1 border ${STATUS_COLORS[status] || "bg-canvas text-muted"}`}
                >
                  <p className="font-semibold text-sm">{historySummary[status]}</p>
                  <p className="text-xs">{STATUS_LABELS[status] || status}</p>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-sm max-h-80 overflow-y-auto">
              {historyRecords.map((r) => (
                <div key={r.id} className="flex justify-between px-2 py-1.5 border-b border-gray-50 last:border-0">
                  <span className="text-ink">
                    {r.date} <span className="text-muted">· {termNameFor(r.term_id)}</span>
                    {r.reason && <span className="text-muted capitalize"> · {r.reason}</span>}
                  </span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium capitalize border ${STATUS_COLORS[r.status]}`}>
                    {STATUS_LABELS[r.status] || r.status}
                  </span>
                </div>
              ))}
              {historyRecords.length === 0 && (
                <p className="text-muted text-sm">No attendance recorded yet for this student.</p>
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
