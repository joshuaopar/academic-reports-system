import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import Sidebar from "./components/Sidebar";
import StudentsPage from "./pages/students/StudentsPage";
import AcademicPage from "./pages/academic/AcademicPage";
import FinancePage from "./pages/finance/FinancePage";
import StaffPage from "./pages/staff/StaffPage";
import PayrollPage from "./pages/payroll/PayrollPage";
import ExamsPage from "./pages/exams/ExamsPage";
import ScholasticPage from "./pages/scholastic/ScholasticPage";
import CommunicationPage from "./pages/communication/CommunicationPage";
import BoardingPage from "./pages/boarding/BoardingPage";
import AttendancePage from "./pages/attendance/AttendancePage";
import LibraryPage from "./pages/library/LibraryPage";
import DashboardHome from "./pages/home/DashboardHome";
import PublicLeaveRequest from "./pages/public/PublicLeaveRequest";

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function Layout({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex-1 min-w-0">
        <div className="md:hidden sticky top-0 z-20 flex items-center gap-3 px-4 py-3 bg-white/70 backdrop-blur-xl border-b border-black/5">
          <button
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="p-2 -ml-2 rounded-lg text-ink active:bg-black/5"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <span className="text-ink font-semibold text-sm">Novic Day and Boarding</span>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/leave-request" element={<PublicLeaveRequest />} />
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <Layout>
                  <Routes>
                    <Route path="/" element={<DashboardHome />} />
                    <Route path="/students" element={<StudentsPage />} />
                    <Route path="/academic" element={<AcademicPage />} />
                    <Route path="/attendance" element={<AttendancePage />} />
                    <Route path="/exams" element={<ExamsPage />} />
                    <Route path="/finance" element={<FinancePage />} />
                    <Route path="/payroll" element={<PayrollPage />} />
                    <Route path="/boarding" element={<BoardingPage />} />
                    <Route path="/library" element={<LibraryPage />} />
                    <Route path="/staff" element={<StaffPage />} />
                    <Route path="/scholastic" element={<ScholasticPage />} />
                    <Route path="/communication" element={<CommunicationPage />} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
