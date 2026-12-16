import shutil, sys
R = "school-erp-backend/app/routers/"
# Set One / Set Two marks table. It was created by hand in the local database, so a new
# database (Render) never had it. Declaring it here lets the app create it by itself.
MIDTERM = (
    "class MidtermResult(Base):\n"
    '    __tablename__ = "midterm_results"\n'
    "    id = Column(Integer, primary_key=True)\n"
    '    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)\n'
    '    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)\n'
    '    term_id = Column(Integer, ForeignKey("terms.id"), nullable=False)\n'
    "    set_number = Column(Integer, nullable=False)\n"
    "    marks = Column(Numeric(5, 2), nullable=False)\n"
    "    __table_args__ = (\n"
    '        UniqueConstraint("student_id", "subject_id", "term_id", "set_number"),\n'
    '        CheckConstraint("set_number in (1, 2)"),\n'
    "    )\n\n"
)
FIXES = {
    R + "marks_flow.py": [
        ("and is_active = 1 order by full_name", "and is_active order by full_name", 2),
        ("where is_active = 1 group by stream_id", "where is_active group by stream_id", 1),
        ("from sqlalchemy import Column, Integer, String\n",
         "from sqlalchemy import CheckConstraint, Column, ForeignKey, Integer, Numeric, String, UniqueConstraint\n", 1),
        ('router = APIRouter(prefix="/marks", tags=["marks"])\n',
         MIDTERM + 'router = APIRouter(prefix="/marks", tags=["marks"])\n', 1),
    ],
    R + "academics_extra.py": [
        ('st.is_active = 1"', 'st.is_active"', 1),
        ('st.is_active = 1 "', 'st.is_active "', 1),
        ('v.is_optional = 0"', 'not v.is_optional"', 1),
        ("select :y, 0 where not exists", "select :y, :f where not exists", 2),
        ('= :y)"), {"y": y})', '= :y)"), {"y": y, "f": False})', 1),
        ('= :y)"), {"y": year})', '= :y)"), {"y": year, "f": False})', 1),
        ("select y.id, :n, 0 from academic_years y", "select y.id, :n, :f from academic_years y", 2),
        ('{"y": y, "n": name})', '{"y": y, "n": name, "f": False})', 1),
        ('{"y": year, "n": name})', '{"y": year, "n": name, "f": False})', 1),
    ],
}
texts, pending = {}, {}
for path, fixes in FIXES.items():
    try:
        text = open(path, encoding="utf-8").read()
    except FileNotFoundError:
        sys.exit("Not found: " + path + ". Run this from the school-erp folder.")
    todo = []
    for old, new, n in fixes:
        done = (new in text) if old in new else (old not in text and new in text)
        if done:
            continue
        if text.count(old) != n:
            sys.exit("NOTHING CHANGED. In %s I expected %d of: %s (found %d)" % (path, n, old, text.count(old)))
        todo.append((old, new))
    texts[path], pending[path] = text, todo
if not any(pending.values()):
    sys.exit("Already fixed. Nothing changed.")
for path, todo in pending.items():
    if not todo:
        continue
    text = texts[path]
    for old, new in todo:
        text = text.replace(old, new)
    shutil.copy(path, path + ".before-postgres")
    open(path, "w", encoding="utf-8").write(text)
    print("fixed", path)
print("Done. Commit and push so Render picks it up.")
