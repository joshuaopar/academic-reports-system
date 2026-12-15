export const MODULES = [
  { key: "students", label: "Students", path: "/students", roles: ["admin", "head_teacher", "class_teacher"] },
  { key: "academic", label: "Academic Setup", path: "/academic", roles: ["admin", "head_teacher"] },
  { key: "attendance", label: "Attendance", path: "/attendance", roles: ["admin", "head_teacher", "class_teacher", "teacher"] },
  { key: "exams", label: "Exams & Results", path: "/exams", roles: ["admin", "head_teacher", "class_teacher", "teacher"] },
  { key: "finance", label: "Finance", path: "/finance", roles: ["admin", "head_teacher", "bursar"] },
  { key: "payroll", label: "Payroll", path: "/payroll", roles: ["admin", "head_teacher", "bursar"] },
  { key: "boarding", label: "Boarding", path: "/boarding", roles: ["admin", "head_teacher", "matron"] },
  { key: "library", label: "Library", path: "/library", roles: ["admin", "head_teacher", "librarian"] },
  { key: "staff", label: "Staff", path: "/staff", roles: ["admin", "head_teacher"] },
  { key: "scholastic", label: "Requirements", path: "/scholastic", roles: ["admin", "head_teacher", "class_teacher"] },
  { key: "communication", label: "Communication", path: "/communication", roles: ["admin", "head_teacher", "bursar", "class_teacher"] },
];

export function modulesForRole(role) {
  return MODULES.filter((m) => m.roles.includes(role));
}
