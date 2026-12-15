import ResultsHome from "./pages/home/ResultsHome";
import ExamsPage from "./pages/exams/ExamsPage";
import MidtermEntry from "./pages/exams/MidtermEntry";
import ReportCardPrint from "./pages/exams/ReportCardPrint";
import StreamSheet from "./pages/exams/StreamSheet";
import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import Sidebar from "./components/Sidebar";
import StudentsPage from "./pages/students/StudentsPage";
import AcademicHub from "./pages/academic/AcademicHub";
import FinanceHub from "./pages/finance/FinanceHub";
import StaffPage from "./pages/staff/StaffPage";
import ScholasticPage from "./pages/scholastic/ScholasticPage";
import CommunicationPage from "./pages/communication/CommunicationPage";
import BoardingPage from "./pages/boarding/BoardingPage";
import LibraryPage from "./pages/library/LibraryPage";
import InventoryPage from "./pages/inventory/InventoryPage";
import DashboardHome from "./pages/home/DashboardHome";
import PublicLeaveRequest from "./pages/public/PublicLeaveRequest";

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function ClassLink() {
  const { user } = useAuth();
  return user ? <Layout><ExamsPage /></Layout> : <Login />;
}

function SheetLink() {
  const { user } = useAuth();
  return user ? <StreamSheet /> : <Login />;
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
          <Route path="/enter/:classId" element={<ClassLink />} />
          <Route path="/sheet/:streamId" element={<SheetLink />} />
          <Route path="/login" element={<Login />} />
          <Route path="/print/report/:studentId" element={<ReportCardPrint />} />
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <Layout>
                  <Routes>
                    <Route path="/" element={<ResultsHome />} />
                    <Route path="/academic" element={<AcademicHub />} />
                    <Route path="/attendance" element={<Navigate to="/academic" replace />} />
                    <Route path="/exams" element={<Navigate to="/academic" replace />} />
                    <Route path="/staff" element={<StaffPage />} />
                    <Route path="/midterm" element={<MidtermEntry />} />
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
