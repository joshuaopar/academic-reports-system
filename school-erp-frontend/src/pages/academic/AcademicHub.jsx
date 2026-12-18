import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import AcademicCurriculum from "./AcademicCurriculum";
import ExamsPage from "../exams/ExamsPage";
import CalendarTab from "./CalendarTab";
import PromotionTab from "./PromotionTab";
import AttendancePage from "../attendance/AttendancePage";
import StudentsPage from "../students/StudentsPage";

const TEACHING = ["admin", "head_teacher", "class_teacher", "teacher"];
const MANAGEMENT = ["admin", "head_teacher"];

const TABS = [
  { key: "students", label: "Students", roles: ["admin", "head_teacher", "class_teacher"], Component: StudentsPage },
  { key: "curriculum", label: "Curriculum", roles: MANAGEMENT, Component: AcademicCurriculum },
  { key: "exams", label: "Exams & Results", roles: TEACHING, Component: ExamsPage },
  { key: "calendar", label: "Calendar", roles: ["admin", "head_teacher"], Component: CalendarTab },
  { key: "promotion", label: "Promotion", roles: ["admin", "head_teacher"], Component: PromotionTab },
];

export default function AcademicHub() {
  const { user } = useAuth();
  const visible = TABS.filter((t) => t.roles.includes(user.role));
  const [tab, setTab] = useState(new URLSearchParams(window.location.search).get("tab") || (visible.length ? visible[0].key : ""));
  const active = visible.find((t) => t.key === tab) || visible[0];

  if (!active) {
    return <p className="p-8 text-muted text-sm">You don't have access to this module.</p>;
  }

  const Active = active.Component;

  return (
    <div>
      <div className="px-4 sm:px-8 pt-4 sm:pt-6">
        <div className="flex overflow-x-auto gap-1 rounded-xl bg-black/[0.05] p-1 w-full sm:w-auto sm:inline-flex">
          {visible.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-lg text-sm font-medium transition ${
                active.key === t.key ? "bg-white text-ink shadow-card" : "text-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <Active />
    </div>
  );
}
