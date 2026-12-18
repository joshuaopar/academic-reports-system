import re
from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import Column, Integer, Boolean, DateTime, String
from sqlalchemy.orm import Session
from app.core.database import Base, get_db, SessionLocal
from app.core.deps import require_roles
from app.models.academic import AcademicYear, Term, SchoolClass, Stream
from app.models.academics_extra import Subject, ExamResult
from app.models.people import Student, UserRole

router = APIRouter(prefix="/promotion", tags=["promotion"])
boss = require_roles(UserRole.ADMIN, UserRole.HEAD_TEACHER)


class PromotionSetting(Base):
    __tablename__ = "promotion_settings"
    id = Column(Integer, primary_key=True)
    auto_on = Column(Boolean, default=True)
    pass_total = Column(Integer, default=200)


class PromotionOverride(Base):
    __tablename__ = "promotion_overrides"
    student_id = Column(Integer, primary_key=True)
    year_id = Column(Integer, primary_key=True)
    decision = Column(String, nullable=False)


class PromotionRun(Base):
    __tablename__ = "promotion_runs"
    id = Column(Integer, primary_key=True)
    year_id = Column(Integer, nullable=False)
    applied_at = Column(DateTime, default=datetime.utcnow)
    automatic = Column(Boolean, default=False)
    moved = Column(Integer, default=0)
    repeated = Column(Integer, default=0)
    completed = Column(Integer, default=0)
    undone = Column(Boolean, default=False)


class PromotionLog(Base):
    __tablename__ = "promotion_log"
    id = Column(Integer, primary_key=True)
    run_id = Column(Integer, nullable=False, index=True)
    student_id = Column(Integer, nullable=False)
    from_stream_id = Column(Integer, nullable=False)
    was_active = Column(Boolean, default=True)


CORE = [re.compile(p, re.I) for p in (r"eng", r"math|mtc", r"s\.?s\.?t|social", r"^\s*sci")]


def level(name):
    m = re.match(r"^\s*(?:p\.?|primary)\s*(\d)\s*$", name or "", re.I)
    return int(m.group(1)) if m else None


def settings(db):
    row = db.get(PromotionSetting, 1)
    if not row:
        row = PromotionSetting(id=1, auto_on=True, pass_total=200)
        db.add(row)
        db.commit()
    return row


def term_of(db, year_id, number):
    for t in db.query(Term).filter(Term.academic_year_id == year_id):
        if re.search(rf"\b{number}\b", t.name or ""):
            return t


def build_plan(db, year_id):
    pass_total = settings(db).pass_total
    t3 = term_of(db, year_id, 3)
    classes = {c.id: c for c in db.query(SchoolClass)}
    streams = {s.id: s for s in db.query(Stream)}
    subjects = {}
    for sub in db.query(Subject):
        subjects.setdefault(sub.school_class_id, []).append(sub)
    marks = {}
    if t3:
        for r in db.query(ExamResult).filter(ExamResult.term_id == t3.id):
            marks[(r.student_id, r.subject_id)] = float(r.marks)
    overrides = {o.student_id: o.decision for o in db.query(PromotionOverride).filter_by(year_id=year_id)}
    by_level = {}
    for c in classes.values():
        if level(c.name):
            by_level[level(c.name)] = c
    items = []
    for st in db.query(Student).filter(Student.is_active == True).order_by(Student.stream_id, Student.full_name):  # noqa: E712
        stream = streams.get(st.stream_id)
        cls = classes.get(stream.school_class_id) if stream else None
        if not cls:
            continue
        subs = subjects.get(cls.id, [])
        lvl = level(cls.name)
        use = subs
        if lvl and lvl >= 4:
            core = [next((x for x in subs if rx.search(x.name)), None) for rx in CORE]
            use = core if all(core) else subs
        got = [marks.get((st.id, x.id)) for x in use]
        complete = bool(use) and all(v is not None for v in got)
        total = round(sum(v for v in got if v is not None), 1) if any(v is not None for v in got) else None
        auto = "missing" if not complete else ("repeat" if total < pass_total else "promote")
        final = overrides[st.id] if overrides.get(st.id) in ("promote", "repeat") else auto
        next_id, completes, label = None, False, f"Stays in {cls.name} {stream.name}"
        if final == "promote" and lvl:
            if lvl >= 7:
                completes, label = True, "Completes primary school"
            elif (lvl + 1) in by_level:
                options = sorted([s for s in streams.values() if s.school_class_id == by_level[lvl + 1].id], key=lambda s: s.name)
                pick = next((s for s in options if s.name == stream.name), options[0] if options else None)
                if pick:
                    next_id, label = pick.id, f"{by_level[lvl + 1].name} {pick.name}"
        if final == "missing":
            label = "Waiting for marks"
        items.append({"id": st.id, "name": st.full_name, "adm": st.admission_number, "class": cls.name, "stream": stream.name,
                      "total": total, "auto": auto, "final": final, "overridden": overrides.get(st.id) in ("promote", "repeat"),
                      "next": label, "next_stream_id": next_id, "completes": completes, "from_stream_id": st.stream_id})
    return {"items": items, "term3": t3.name if t3 else None}


def apply_run(db, year_id, automatic):
    plan = build_plan(db, year_id)
    run = PromotionRun(year_id=year_id, automatic=automatic)
    db.add(run)
    db.flush()
    for it in plan["items"]:
        student = db.get(Student, it["id"])
        if it["final"] == "promote" and (it["next_stream_id"] or it["completes"]):
            db.add(PromotionLog(run_id=run.id, student_id=student.id, from_stream_id=student.stream_id, was_active=bool(student.is_active)))
            if it["next_stream_id"]:
                student.stream_id = it["next_stream_id"]
                run.moved += 1
            else:
                student.is_active = False
                run.completed += 1
        elif it["final"] == "repeat":
            run.repeated += 1
    db.commit()
    return run


def run_auto():
    """Runs on opening day of next year's Term 1 (from the Calendar). Once per year."""
    db = SessionLocal()
    try:
        if not settings(db).auto_on:
            return
        for y in db.query(AcademicYear).order_by(AcademicYear.year):
            nxt = db.query(AcademicYear).filter(AcademicYear.year == y.year + 1).first()
            t1 = term_of(db, nxt.id, 1) if nxt else None
            if not t1 or not t1.start_date or t1.start_date > date.today():
                continue
            if db.query(PromotionRun).filter_by(year_id=y.id).first():
                continue
            apply_run(db, y.id, True)
    except Exception as e:  # never stop the server because of this
        db.rollback()
        print("Automatic promotion skipped:", e)
    finally:
        db.close()


def describe(db, year_id):
    plan = build_plan(db, year_id)
    s = settings(db)
    year = db.get(AcademicYear, year_id)
    nxt = db.query(AcademicYear).filter(AcademicYear.year == year.year + 1).first() if year else None
    t1 = term_of(db, nxt.id, 1) if nxt else None
    run = db.query(PromotionRun).filter_by(year_id=year_id).order_by(PromotionRun.id.desc()).first()
    count = lambda key: sum(1 for i in plan["items"] if i["final"] == key)
    return {"year": year.year if year else None, "term3": plan["term3"], "pass_total": s.pass_total, "auto_on": bool(s.auto_on),
            "opening": str(t1.start_date) if t1 and t1.start_date else None, "items": plan["items"],
            "counts": {"promote": count("promote"), "repeat": count("repeat"), "missing": count("missing"),
                       "completing": sum(1 for i in plan["items"] if i["completes"])},
            "last_run": {"at": run.applied_at.strftime("%d %b %Y"), "moved": run.moved, "repeated": run.repeated, "completed": run.completed,
                         "automatic": bool(run.automatic), "undone": bool(run.undone)} if run else None}


@router.get("/{year_id}", dependencies=[Depends(boss)])
def view(year_id: int, db: Session = Depends(get_db)):
    if not db.get(AcademicYear, year_id):
        raise HTTPException(404, "Year not found")
    return describe(db, year_id)


@router.post("/settings", dependencies=[Depends(boss)])
def save_settings(p: dict, db: Session = Depends(get_db)):
    s = settings(db)
    if "auto_on" in p:
        s.auto_on = bool(p["auto_on"])
    if "pass_total" in p:
        value = int(p["pass_total"])
        if not 0 <= value <= 1000:
            raise HTTPException(400, "Enter a total between 0 and 1000")
        s.pass_total = value
    db.commit()
    return {"ok": True}


@router.post("/override", dependencies=[Depends(boss)])
def override(p: dict, db: Session = Depends(get_db)):
    sid, yid, decision = int(p["student_id"]), int(p["year_id"]), p.get("decision")
    row = db.get(PromotionOverride, (sid, yid))
    if decision in ("promote", "repeat"):
        if row:
            row.decision = decision
        else:
            db.add(PromotionOverride(student_id=sid, year_id=yid, decision=decision))
    elif row:
        db.delete(row)
    db.commit()
    return {"ok": True}


@router.post("/{year_id}/apply", dependencies=[Depends(boss)])
def apply_now(year_id: int, db: Session = Depends(get_db)):
    if not db.get(AcademicYear, year_id):
        raise HTTPException(404, "Year not found")
    run = apply_run(db, year_id, False)
    return {"moved": run.moved, "repeated": run.repeated, "completed": run.completed}


@router.post("/{year_id}/undo", dependencies=[Depends(boss)])
def undo(year_id: int, db: Session = Depends(get_db)):
    run = db.query(PromotionRun).filter_by(year_id=year_id, undone=False).order_by(PromotionRun.id.desc()).first()
    if not run:
        raise HTTPException(400, "There is no promotion to undo")
    for log in db.query(PromotionLog).filter_by(run_id=run.id):
        student = db.get(Student, log.student_id)
        if student:
            student.stream_id, student.is_active = log.from_stream_id, bool(log.was_active)
    run.undone = True
    db.commit()
    return {"ok": True}
