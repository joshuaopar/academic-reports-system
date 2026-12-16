from sqlalchemy import text
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.routers.marks_flow import guard, initials
from app.core.deps import get_current_user, require_roles
from app.models.people import UserRole, Student
from app.models.academics_extra import Subject, ExamResult
from app.schemas.academics_extra import (
    SubjectCreate, SubjectOut,
    ExamResultBulkCreate, ExamResultOut,
    ReportCardOut, ReportCardSubject,
)

router = APIRouter(prefix="/academics", tags=["exams"])

teacher_roles = require_roles(UserRole.ADMIN, UserRole.HEAD_TEACHER, UserRole.CLASS_TEACHER, UserRole.TEACHER)


def r1(x):
    """Round to 1 decimal, halves up (75.25 -> 75.3)."""
    from decimal import ROUND_HALF_UP
    return float(Decimal(str(x)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def calculate_grade(marks: Decimal) -> str:
    """Uganda primary grading scale (D1 to F9)."""
    m = float(marks)
    for floor, g in ((90, "D1"), (80, "D2"), (75, "C3"), (65, "C4"),
                     (60, "C5"), (55, "C6"), (50, "P7"), (40, "P8")):
        if m >= floor:
            return g
    return "F9"


# ---- Subjects ----

@router.post("/subjects", response_model=SubjectOut, dependencies=[Depends(teacher_roles)])
def create_subject(payload: SubjectCreate, db: Session = Depends(get_db)):
    subject = Subject(**payload.dict())
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return subject


@router.get("/subjects", response_model=List[SubjectOut])
def list_subjects(
    school_class_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    query = db.query(Subject)
    if school_class_id is not None:
        query = query.filter(Subject.school_class_id == school_class_id)
    return query.all()


# ---- Exam Results ----

@router.post("/exam-results", response_model=List[ExamResultOut], dependencies=[Depends(teacher_roles), Depends(guard)])
def record_exam_results(payload: ExamResultBulkCreate, db: Session = Depends(get_db)):
    if any(e.marks < 0 or e.marks > 100 for e in payload.entries):
        raise HTTPException(status_code=400, detail="Marks must be between 0 and 100")
    results = []
    for entry in payload.entries:
        grade = calculate_grade(entry.marks)
        existing = (
            db.query(ExamResult)
            .filter(
                ExamResult.student_id == entry.student_id,
                ExamResult.subject_id == entry.subject_id,
                ExamResult.term_id == payload.term_id,
            )
            .first()
        )
        if existing:
            existing.marks = entry.marks
            existing.grade = grade
            record = existing
        else:
            record = ExamResult(
                student_id=entry.student_id,
                subject_id=entry.subject_id,
                term_id=payload.term_id,
                marks=entry.marks,
                grade=grade,
            )
            db.add(record)
        results.append(record)

    db.commit()
    for r in results:
        db.refresh(r)
    return results


# ---- Report Card ----

@router.get("/report-card/{student_id}/{term_id}", response_model=ReportCardOut)
def get_report_card(
    student_id: int, term_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    student = db.query(Student).get(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    results = (
        db.query(ExamResult)
        .filter(ExamResult.student_id == student_id, ExamResult.term_id == term_id)
        .all()
    )
    if not results:
        raise HTTPException(status_code=404, detail="No exam results found for this student/term")

    subjects = []
    total = Decimal("0")
    for r in results:
        subject = db.query(Subject).get(r.subject_id)
        subjects.append(ReportCardSubject(subject_name=subject.name, marks=r.marks, grade=r.grade))
        total += r.marks

    average = total / len(results)

    return ReportCardOut(
        student_id=student.id,
        student_name=student.full_name,
        term_id=term_id,
        subjects=subjects,
        total_marks=total,
        average_marks=average,
    )


# ---- Full printable report ----

GRADE_POINTS = {"D1": 1, "D2": 2, "C3": 3, "C4": 4, "C5": 5, "C6": 6, "P7": 7, "P8": 8, "F9": 9}
REMARKS = {"D1": "Excellent!", "D2": "Very good.", "C3": "Good work.", "C4": "Fairly good.",
           "C5": "Fair.", "C6": "Fair.", "P7": "Weak.", "P8": "Weak.", "F9": "Needs help."}
CORE_KEYS = ("math", "english", "social", "science")


def division_for(agg: int) -> str:
    if agg <= 12:
        return "1"
    if agg <= 23:
        return "2"
    if agg <= 29:
        return "3"
    if agg <= 34:
        return "4"
    return "U"


@router.get("/report/{student_id}/{term_id}")
def full_report(student_id: int, term_id: int, db: Session = Depends(get_db),
                current_user=Depends(get_current_user)):
    student = db.query(Student).get(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    info = db.execute(text(
        "select c.id, c.name, s.name from streams s "
        "join school_classes c on c.id = s.school_class_id where s.id = :sid"
    ), {"sid": student.stream_id}).first()
    term = db.execute(text(
        "select t.name, y.year from terms t "
        "join academic_years y on y.id = t.academic_year_id where t.id = :t"
    ), {"t": term_id}).first()
    if not info or not term:
        raise HTTPException(status_code=404, detail="Class or term not found")

    rows = db.execute(text(
        "select r.student_id, r.subject_id, r.marks from exam_results r "
        "join students st on st.id = r.student_id "
        "join streams s on s.id = st.stream_id "
        "where s.school_class_id = :c and r.term_id = :t and st.is_active = true"
    ), {"c": info[0], "t": term_id}).all()

    totals, mine = {}, {}
    for sid, subj, marks in rows:
        totals[sid] = totals.get(sid, 0.0) + float(marks)
        if sid == student_id:
            mine[subj] = float(marks)

    subject_rows = db.execute(text(
        "select id, name, coalesce(full_marks, 100) from subjects where school_class_id = :c order by id"
    ), {"c": info[0]}).all()
    full_of = {sid: fm for sid, _n, fm in subject_rows}
    teachers_by_subject = {nm: initials(db, sid, student.stream_id) for sid, nm, _fm in subject_rows}

    # School fees = all non-optional vote heads set for this class and term
    fee = db.execute(text(
        "select sum(f.day_amount), sum(f.boarder_amount) from fee_structure_items f "
        "join vote_heads v on v.id = f.vote_head_id "
        "where f.school_class_id = :c and f.term_id = :t and v.is_optional = false"
    ), {"c": info[0], "t": term_id}).first()

    lines, core_points = [], []
    for sid, name, _fm in subject_rows:
        if sid not in mine:
            continue
        g = calculate_grade(mine[sid])
        lines.append({"subject": name, "marks": mine[sid], "grade": g, "remark": REMARKS[g], "teacher": initials(db, sid, student.stream_id),
                      "full_marks": full_of[sid]})
        if any(k in name.lower() for k in CORE_KEYS):
            core_points.append(GRADE_POINTS[g])

    my_total = sum(mine.values())
    position = out_of = None
    if mine:
        position = 1 + sum(1 for t in totals.values() if t > my_total)
        out_of = len(totals) + (0 if student_id in totals else 1)

    aggregates = division = None
    if len(core_points) == 4:
        aggregates = sum(core_points)
        division = division_for(aggregates)

    mid = {}
    for n in (1, 2):
        mrows = db.execute(text(
            "select subject_id, marks from midterm_results "
            "where student_id = :s and term_id = :t and set_number = :n"
        ), {"s": student_id, "t": term_id, "n": n}).all()
        got = {sj: float(m) for sj, m in mrows}
        mlines, mcore = [], []
        for subj_id, subj_name, _fm in subject_rows:
            if subj_id not in got:
                continue
            g = calculate_grade(got[subj_id])
            mlines.append({"subject": subj_name, "marks": got[subj_id], "grade": g,
                           "full_marks": full_of[subj_id]})
            if any(k in subj_name.lower() for k in CORE_KEYS):
                mcore.append(GRADE_POINTS[g])
        full4 = len(mcore) == 4
        mid[str(n)] = {
            "subjects": mlines,
            "average": r1(sum(got.values()) / len(mlines)) if mlines else None,
            "aggregates": sum(mcore) if full4 else None,
            "division": division_for(sum(mcore)) if full4 else None,
        }

    return {
        "student": {
            "id": student.id, "full_name": student.full_name,
            "admission_number": student.admission_number, "lin": student.lin,
            "house": student.house, "sex": student.sex, "photo_url": student.photo_url,
        },
        "class_name": info[1], "stream_name": info[2],
        "term_name": term[0], "year": term[1],
        "subjects": lines,
        "total": my_total,
        "average": r1(my_total / len(lines)) if lines else None,
        "position": position, "out_of": out_of,
        "aggregates": aggregates, "division": division,
        "midterm": mid,
        "teachers": teachers_by_subject,
        "class_teacher": "".join(w[0] for w in (db.execute(text(
            "select s.full_name from streams t join staff s on s.id = t.class_teacher_id where t.id = :i"),
            {"i": student.stream_id}).scalar() or "").split()).upper(),
        "fees": ({"day": float(fee[0]), "boarder": float(fee[1])} if fee and fee[0] is not None else None),
    }


# ---- Mid-term results ----

from pydantic import BaseModel


class MidtermEntry(BaseModel):
    student_id: int
    subject_id: int
    marks: float


class MidtermBulk(BaseModel):
    term_id: int
    set_number: int
    entries: List[MidtermEntry]


@router.post("/midterm-results", dependencies=[Depends(teacher_roles), Depends(guard)])
def save_midterm(payload: MidtermBulk, db: Session = Depends(get_db)):
    if payload.set_number not in (1, 2):
        raise HTTPException(status_code=400, detail="set_number must be 1 or 2")
    for e in payload.entries:
        if e.marks < 0 or e.marks > 100:
            raise HTTPException(status_code=400, detail="Marks must be between 0 and 100")
        db.execute(text(
            "insert into midterm_results (student_id, subject_id, term_id, set_number, marks) "
            "values (:st, :su, :t, :n, :m) "
            "on conflict (student_id, subject_id, term_id, set_number) "
            "do update set marks = excluded.marks"
        ), {"st": e.student_id, "su": e.subject_id, "t": payload.term_id,
            "n": payload.set_number, "m": e.marks})
    db.commit()
    return {"saved": len(payload.entries)}


@router.get("/midterm-results/{term_id}/{set_number}/{subject_id}")
def read_midterm(term_id: int, set_number: int, subject_id: int,
                 db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    rows = db.execute(text(
        "select student_id, marks from midterm_results "
        "where term_id = :t and set_number = :n and subject_id = :s"
    ), {"t": term_id, "n": set_number, "s": subject_id}).all()
    return [{"student_id": r[0], "marks": float(r[1])} for r in rows]


# ---- Class roster (for mark entry) ----

@router.get("/class-roster/{class_id}")
def class_roster(class_id: int, db: Session = Depends(get_db),
                 current_user=Depends(get_current_user)):
    rows = db.execute(text(
        "select st.id, st.full_name, st.admission_number, s.name "
        "from students st join streams s on s.id = st.stream_id "
        "where s.school_class_id = :c and st.is_active = true "
        "order by s.name, st.full_name"
    ), {"c": class_id}).all()
    return [{"id": r[0], "full_name": r[1], "admission_number": r[2], "stream": r[3]} for r in rows]


@router.get("/exam-results/{term_id}/{subject_id}", dependencies=[Depends(teacher_roles)])
def read_exam_results(term_id: int, subject_id: int, db: Session = Depends(get_db)):
    rows = db.query(ExamResult).filter(ExamResult.term_id == term_id, ExamResult.subject_id == subject_id).all()
    return [{"student_id": r.student_id, "marks": float(r.marks)} for r in rows]


@router.get("/term-years")
def term_years(db: Session = Depends(get_db)):
    from datetime import date
    this_year = date.today().year
    for y in (this_year, this_year + 1):
        db.execute(text(
            "insert into academic_years (year, is_current) select :y, false where not exists "
            "(select 1 from academic_years where cast(year as integer) = :y)"), {"y": y})
        for name in ("Term 1", "Term 2", "Term 3"):
            db.execute(text(
                "insert into terms (academic_year_id, name, is_current) "
                "select y.id, :n, false from academic_years y where cast(y.year as integer) = :y "
                "and not exists (select 1 from terms t where t.academic_year_id = y.id and t.name = :n)"),
                {"y": y, "n": name})
    db.commit()
    rows = db.execute(text(
        "select t.id, t.name, t.is_current, y.year from terms t "
        "join academic_years y on y.id = t.academic_year_id "
        "order by y.year desc, t.name"
    )).all()
    return [dict(row._mapping) for row in rows]


@router.post("/years/{year}")
def open_year(year: int, db: Session = Depends(get_db)):
    if 2026 <= year <= 9999:
        db.execute(text(
            "insert into academic_years (year, is_current) select :y, false where not exists "
            "(select 1 from academic_years where cast(year as integer) = :y)"), {"y": year})
        for name in ("Term 1", "Term 2", "Term 3"):
            db.execute(text(
                "insert into terms (academic_year_id, name, is_current) "
                "select y.id, :n, false from academic_years y where cast(y.year as integer) = :y "
                "and not exists (select 1 from terms t where t.academic_year_id = y.id and t.name = :n)"),
                {"y": year, "n": name})
        db.commit()
    return term_years(db)
