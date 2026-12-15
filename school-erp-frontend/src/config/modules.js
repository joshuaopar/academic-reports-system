export const MODULES = [
  { key: "home", label: "Dashboard", path: "/", roles: ["admin", "head_teacher", "class_teacher", "teacher"] },
  { key: "academic", label: "Results and Reports", path: "/academic", roles: ["admin", "head_teacher", "class_teacher", "teacher"] },
  { key: "staff", label: "Staff", path: "/staff", roles: ["admin", "head_teacher"] },
];

export function modulesForRole(role) {
  return MODULES.filter((m) => m.roles.includes(role));
}
