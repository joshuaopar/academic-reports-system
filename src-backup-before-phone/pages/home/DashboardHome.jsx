import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../api/client";

function StatCard({ label, value, sub }) {
  return (
    <div className="bg-surface rounded-2xl shadow-card p-5 border-t-2 border-amber">
      <p className="text-muted text-xs font-medium uppercase tracking-wide">{label}</p>
      <p className="font-display text-3xl font-semibold text-ink mt-1.5 tabular-nums">{value}</p>
      {sub && <p className="text-muted text-xs mt-1">{sub}</p>}
    </div>
  );
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function DashboardHome() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [studentCount, setStudentCount] = useState(0);
  const [unpaidCount, setUnpaidCount] = useState(0);
  const [unpaidTotal, setUnpaidTotal] = useState(0);
  const [attendanceSummary, setAttendanceSummary] = useState({ present: 0, absent: 0, late: 0, excused: 0 });
  const [staffCount, setStaffCount] = useState(0);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const results = await Promise.allSettled([
          api.get("/students?is_active=true"),
          api.get("/finance/invoices"),
          api.get(`/attendance?date=${todayStr()}`),
          api.get("/staff"),
        ]);

        const [studentsRes, invoicesRes, attendanceRes, staffRes] = results;

        if (studentsRes.status === "fulfilled") {
          setStudentCount(studentsRes.value.length);
        }

        if (invoicesRes.status === "fulfilled") {
          const unpaid = invoicesRes.value.filter(
            (inv) => inv.status === "unpaid" || inv.status === "partially_paid"
          );
          setUnpaidCount(unpaid.length);
          const total = unpaid.reduce(
            (sum, inv) => sum + (Number(inv.amount_due) - Number(inv.amount_paid)),
            0
          );
          setUnpaidTotal(total);
        }

        if (attendanceRes.status === "fulfilled") {
          const summary = { present: 0, absent: 0, late: 0, excused: 0 };
          attendanceRes.value.forEach((r) => {
            if (summary[r.status] !== undefined) summary[r.status] += 1;
          });
          setAttendanceSummary(summary);
        }

        if (staffRes.status === "fulfilled") {
          setStaffCount(staffRes.value.length);
        }

        const anyFailed = results.some((r) => r.status === "rejected");
        if (anyFailed) {
          setError("Some stats couldn't be loaded — you may not have permission to view all of them.");
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold text-ink mb-1">Welcome, {user.username}</h1>
      <p className="text-muted text-sm mb-6">Here's what's happening today.</p>

      {error && (
        <div className="mb-4 rounded-lg bg-amber-50 text-amber-700 text-sm px-3 py-2">{error}</div>
      )}

      {loading ? (
        <p className="text-muted text-sm">Loading...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Active Students" value={studentCount} />
            <StatCard label="Staff" value={staffCount} />
            <StatCard
              label="Unpaid Invoices"
              value={unpaidCount}
              sub={unpaidCount > 0 ? `UGX ${unpaidTotal.toLocaleString()} outstanding` : "All caught up"}
            />
            <StatCard
              label="Present Today"
              value={attendanceSummary.present}
              sub={`${attendanceSummary.absent} absent · ${attendanceSummary.late} late`}
            />
          </div>

          <div className="bg-surface rounded-2xl shadow-card p-5 max-w-md">
            <p className="text-ink font-medium">{user.username}</p>
            <p className="text-muted text-sm mt-1 capitalize">Role: {user.role.replace("_", " ")}</p>
          </div>
        </>
      )}
    </div>
  );
}
