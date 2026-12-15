import os, shutil, sys
FR = "school-erp-frontend/src"
edits = {
 f"{FR}/config/modules.js": [
  ('  { key: "finance", label: "Finance", path: "/finance", roles: ["admin", "head_teacher", "bursar"] },\n', ''),
  ('  { key: "boarding", label: "Boarding", path: "/boarding", roles: ["admin", "head_teacher", "matron"] },\n', ''),
  ('  { key: "library", label: "Library", path: "/library", roles: ["admin", "head_teacher", "librarian"] },\n', ''),
  ('  { key: "scholastic", label: "Requirements", path: "/scholastic", roles: ["admin", "head_teacher", "class_teacher"] },\n', ''),
  ('  { key: "communication", label: "Communication", path: "/communication", roles: ["admin", "head_teacher", "bursar", "class_teacher"] },\n', ''),
 ],
 f"{FR}/App.jsx": [
  ('<Route path="/" element={<DashboardHome />} />', '<Route path="/" element={<Navigate to="/academic" replace />} />'),
  ('                    <Route path="/finance" element={<FinanceHub />} />\n', ''),
  ('                    <Route path="/payroll" element={<Navigate to="/finance" replace />} />\n', ''),
  ('                    <Route path="/boarding" element={<BoardingPage />} />\n', ''),
  ('                    <Route path="/library" element={<LibraryPage />} />\n', ''),
  ('                    <Route path="/scholastic" element={<ScholasticPage />} />\n', ''),
  ('                    <Route path="/communication" element={<CommunicationPage />} />\n', ''),
  ('          <Route path="/leave-request" element={<PublicLeaveRequest />} />\n', ''),
 ],
 f"{FR}/pages/academic/AcademicHub.jsx": [
  ('  { key: "attendance", label: "Attendance", roles: TEACHING, Component: AttendancePage },\n', ''),
 ],
}
todo = {}
for path, reps in edits.items():
    try: text = open(path, encoding="utf-8").read()
    except FileNotFoundError: sys.exit(f"Not found: {path}. Run from the school-erp folder.")
    for old, new in reps:
        if text.count(old) == 1: continue
        if old not in text and (new == "" or new in text): continue   # already done
        sys.exit(f"NOT changed. Cannot find in {path}:\n  {old.strip()[:90]}")
    todo[path] = text
changed = 0
for path, text in todo.items():
    orig = text
    for old, new in edits[path]:
        text = text.replace(old, new)
    if text == orig:
        print("already done:", path); continue
    if not os.path.exists(path + ".before-reportsonly"):
        shutil.copy(path, path + ".before-reportsonly")
    open(path, "w", encoding="utf-8").write(text)
    print("updated", path); changed += 1
print("Done. The menu now shows Students, Academic and Staff only.")
