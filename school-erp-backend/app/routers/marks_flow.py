from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import Session
from app.core.database import Base, get_db
from app.core.deps import get_current_user, require_roles
from app.core.security import hash_password
from app.models.people import User, UserRole, Staff
from app.models.academic import SchoolClass, Stream
from app.models.academics_extra import Subject

class Assignment(Base):
    __tablename__ = "teacher_assignments"
    user_id = Column(Integer, primary_key=True)
    subject_id = Column(Integer, primary_key=True)

class Sheet(Base):
    __tablename__ = "mark_sheets"
    term_id = Column(Integer, primary_key=True)
    exam = Column(String, primary_key=True)
    subject_id = Column(Integer, primary_key=True)
    status = Column(String, nullable=False)

router = APIRouter(prefix="/marks", tags=["marks"])
boss = require_roles(UserRole.ADMIN, UserRole.HEAD_TEACHER)
TEACHERS = [UserRole.TEACHER, UserRole.CLASS_TEACHER]

def is_boss(u):
    return u.role in (UserRole.ADMIN, UserRole.HEAD_TEACHER)

def allowed(db, u, subject_id):
    if not is_boss(u) and not db.get(Assignment, (u.id, subject_id)):
        raise HTTPException(403, "This subject is not assigned to you")

async def guard(request: Request, u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    body = await request.json()
    exam = str(body.get("set_number", "end"))
    for sid in {int(e["subject_id"]) for e in body.get("entries", [])}:
        allowed(db, u, sid)
        if db.get(Sheet, (int(body["term_id"]), exam, sid)):
            raise HTTPException(400, "These marks are submitted and locked")
    if not is_boss(u):
        pairs = {(int(e["student_id"]), int(e["subject_id"])) for e in body.get("entries", []) if "student_id" in e and "subject_id" in e}
        if pairs:
            from sqlalchemy import text
            listed_students = ",".join(str(i) for i in {p[0] for p in pairs})
            where = dict(db.execute(text("select id, stream_id from students where id in (" + listed_students + ")")).all())
            for stu, sub in pairs:
                if where.get(stu) is not None and not _teaches_stream(db, u.id, sub, where[stu]):
                    raise HTTPException(403, "This subject is not assigned to you for this stream")
    ids = {int(e["student_id"]) for e in body.get("entries", []) if "student_id" in e}
    if ids:
        from sqlalchemy import text
        listed = ",".join(str(i) for i in ids)
        for (stream_id,) in db.execute(text("select distinct stream_id from students where id in (" + listed + ")")).all():
            sheet = db.get(StreamSheet, (int(body["term_id"]), exam, stream_id))
            if sheet and (sheet.status == "verified" or (sheet.status == "submitted" and not is_boss(u))):
                raise HTTPException(400, "This stream's marks are " + sheet.status + " and locked. Ask the admin to return them.")

@router.get("/subjects")
def subjects(class_id: int, u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Subject).filter(Subject.school_class_id == class_id)
    if not is_boss(u):
        q = q.join(Assignment, Assignment.subject_id == Subject.id).filter(Assignment.user_id == u.id)
    return [{"id": s.id, "name": s.name + (f" ({t.full_name})" if (t := teacher_of(db, s.id)) else "")} for s in q.all()]

@router.get("/status/{term_id}/{exam}/{subject_id}")
def status(term_id: int, exam: str, subject_id: int, u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(Sheet, (term_id, exam, subject_id))
    return {"status": row.status if row else "open"}

@router.post("/status")
def set_status(p: dict, u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    key = (int(p["term_id"]), str(p["exam"]), int(p["subject_id"]))
    row = db.get(Sheet, key)
    if p["action"] == "submit":
        allowed(db, u, key[2])
        if not row:
            db.add(Sheet(term_id=key[0], exam=key[1], subject_id=key[2], status="submitted"))
    elif not is_boss(u) or not row:
        raise HTTPException(403, "Only the head teacher or admin can do this, after submission")
    elif p["action"] == "approve":
        row.status = "approved"
    else:
        db.delete(row)
    db.commit()
    return {"ok": True}

@router.get("/admin/{term_id}/{exam}", dependencies=[Depends(boss)])
def overview(term_id: int, exam: str, db: Session = Depends(get_db)):
    classes = {c.id: c.name for c in db.query(SchoolClass).all()}
    done = {s.subject_id: s.status for s in db.query(Sheet).filter_by(term_id=term_id, exam=exam)}
    return {
        "teachers": [{"id": t.id, "name": t.username} for t in db.query(User).filter(User.role.in_(TEACHERS))],
        "subjects": [{"id": s.id, "name": f"{classes.get(s.school_class_id)} {s.name}", "status": done.get(s.id, "not submitted")}
                     for s in db.query(Subject).order_by(Subject.school_class_id)],
        "assigned": [[a.user_id, a.subject_id] for a in db.query(Assignment)],
    }

@router.post("/teachers", dependencies=[Depends(boss)])
def add_teacher(p: dict, db: Session = Depends(get_db)):
    name, pw = p.get("username", "").strip(), p.get("password", "")
    if not name or len(pw) < 8:
        raise HTTPException(400, "Enter a username and a password of 8 or more characters")
    if db.query(User).filter(User.username == name).first():
        raise HTTPException(400, "That username is taken")
    db.add(User(username=name, hashed_password=hash_password(pw), role=UserRole.TEACHER))
    db.commit()
    return {"ok": True}

@router.post("/assign", dependencies=[Depends(boss)])
def assign(p: dict, db: Session = Depends(get_db)):
    key = (int(p["user_id"]), int(p["subject_id"]))
    row = db.get(Assignment, key)
    if row:
        db.delete(row)
    else:
        db.add(Assignment(user_id=key[0], subject_id=key[1]))
        db.query(AssignmentStream).filter(AssignmentStream.user_id == key[0], AssignmentStream.subject_id == key[1]).delete(synchronize_session=False)
    db.commit()
    return {"ok": True}

def teacher_of(db, subject_id):
    rows = db.query(Staff).join(User, User.staff_id == Staff.id).join(Assignment, Assignment.user_id == User.id)
    return rows.filter(Assignment.subject_id == subject_id).first()

def initials(db, subject_id):
    s = teacher_of(db, subject_id)
    return "".join(w[0] for w in s.full_name.split()).upper() if s else ""

@router.get("/staff", dependencies=[Depends(boss)])
def teaching_staff(db: Session = Depends(get_db)):
    classes = {c.id: c.name for c in db.query(SchoolClass).all()}
    logins = {u.staff_id: u for u in db.query(User).filter(User.staff_id.isnot(None))}
    given = [(a.user_id, a.subject_id) for a in db.query(Assignment)]
    return {
        "staff": [{"id": s.id, "name": s.full_name, "username": logins[s.id].username if s.id in logins else None,
                   "user_id": logins[s.id].id if s.id in logins else None,
                   "subjects": [x for u, x in given if s.id in logins and u == logins[s.id].id]}
                  for s in db.query(Staff).filter(Staff.role.in_(TEACHERS))],
        "subjects": [{"id": s.id, "name": f"{classes.get(s.school_class_id)} {s.name}"}
                     for s in db.query(Subject).order_by(Subject.school_class_id)],
        "streams": [{"id": t.id, "name": f"{classes.get(t.school_class_id)} {t.name}", "teacher": t.class_teacher_id}
                    for t in db.query(Stream)],
    }

@router.post("/login", dependencies=[Depends(boss)])
def give_login(p: dict, db: Session = Depends(get_db)):
    staff = db.get(Staff, int(p["staff_id"]))
    name, pw = p.get("username", "").strip(), p.get("password", "")
    if not staff or staff.role not in TEACHERS or staff.user:
        raise HTTPException(400, "Choose a teacher who has no login yet")
    old = db.query(User).filter(User.username == name).first()
    if old:
        if old.staff_id or old.role not in TEACHERS:
            raise HTTPException(400, "That username is taken")
        old.staff_id = staff.id
    else:
        if not name or len(pw) < 8:
            raise HTTPException(400, "Enter a username and a password of 8 or more characters")
        db.add(User(staff_id=staff.id, username=name, hashed_password=hash_password(pw), role=staff.role))
    db.commit()
    return {"ok": True}


# ---- Per-stream sheets: offline spreadsheet, check and verify ----

class StreamSheet(Base):
    __tablename__ = "stream_sheets"
    term_id = Column(Integer, primary_key=True)
    exam = Column(String, primary_key=True)
    stream_id = Column(Integer, primary_key=True)
    status = Column(String, nullable=False)  # submitted or verified; no row means open


def _stream_or_404(db, stream_id):
    st = db.get(Stream, stream_id)
    if not st:
        raise HTTPException(404, "Stream not found")
    return st


def _stream_subjects(db, u, stream):
    q = db.query(Subject).filter(Subject.school_class_id == stream.school_class_id)
    if not is_boss(u):
        q = q.join(Assignment, Assignment.subject_id == Subject.id).filter(Assignment.user_id == u.id)
    subs = q.order_by(Subject.id).all()
    if is_boss(u):
        return subs
    return [x for x in subs if _teaches_stream(db, u.id, x.id, stream.id)]


@router.get("/stream/{stream_id}")
def stream_sheet(stream_id: int, term_id: int, exam: str,
                 u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from sqlalchemy import text
    from app.models.academic import Term
    from app.models.academics_extra import ExamResult
    st = _stream_or_404(db, stream_id)
    cls = db.get(SchoolClass, st.school_class_id)
    term = db.get(Term, term_id)
    learners = db.execute(text(
        "select id, full_name, admission_number from students "
        "where stream_id = :s and is_active = true order by full_name"), {"s": stream_id}).all()
    ids = [r[0] for r in learners]
    subs = _stream_subjects(db, u, st)
    marks = {}
    for sub in subs:
        got = {}
        if ids:
            if exam == "end":
                rows = db.query(ExamResult).filter(
                    ExamResult.term_id == term_id, ExamResult.subject_id == sub.id,
                    ExamResult.student_id.in_(ids)).all()
                got = {str(r.student_id): float(r.marks) for r in rows}
            else:
                try:
                    rows = db.execute(text(
                        "select student_id, marks from midterm_results "
                        "where term_id = :t and set_number = :n and subject_id = :s"),
                        {"t": term_id, "n": int(exam), "s": sub.id}).all()
                    got = {str(r[0]): float(r[1]) for r in rows if r[0] in ids}
                except Exception:
                    db.rollback()
        marks[str(sub.id)] = got
    row = db.get(StreamSheet, (term_id, exam, stream_id))
    return {
        "stream": {"id": st.id, "name": st.name, "class_id": st.school_class_id,
                   "class_name": cls.name if cls else ""},
        "term_name": getattr(term, "name", "") if term else "",
        "learners": [{"id": r[0], "name": r[1], "adm": r[2]} for r in learners],
        "subjects": [{"id": s.id, "name": s.name} for s in subs],
        "marks": marks,
        "status": row.status if row else "open",
    }


@router.post("/stream/{stream_id}/submit")
def stream_submit(stream_id: int, p: dict,
                  u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    st = _stream_or_404(db, stream_id)
    if not _stream_subjects(db, u, st):
        raise HTTPException(403, "No subjects are assigned to you in this class")
    key = (int(p["term_id"]), str(p["exam"]), stream_id)
    row = db.get(StreamSheet, key)
    if row and row.status == "verified":
        raise HTTPException(400, "This stream is already verified")
    if not row:
        db.add(StreamSheet(term_id=key[0], exam=key[1], stream_id=key[2], status="submitted"))
    db.commit()
    return {"ok": True}


@router.post("/stream/{stream_id}/review", dependencies=[Depends(boss)])
def stream_review(stream_id: int, p: dict, db: Session = Depends(get_db)):
    _stream_or_404(db, stream_id)
    key = (int(p["term_id"]), str(p["exam"]), stream_id)
    row = db.get(StreamSheet, key)
    action = p.get("action")
    if action == "verify":
        if row:
            row.status = "verified"
        else:
            db.add(StreamSheet(term_id=key[0], exam=key[1], stream_id=key[2], status="verified"))
    elif action == "return":
        if row:
            db.delete(row)
    else:
        raise HTTPException(400, "Unknown action")
    db.commit()
    return {"ok": True}


@router.get("/stream-status/{term_id}/{exam}", dependencies=[Depends(boss)])
def stream_status(term_id: int, exam: str, db: Session = Depends(get_db)):
    from sqlalchemy import text
    classes = {c.id: c.name for c in db.query(SchoolClass).all()}
    done = {r.stream_id: r.status for r in db.query(StreamSheet).filter_by(term_id=term_id, exam=exam)}
    counts = {r[0]: r[1] for r in db.execute(text(
        "select stream_id, count(*) from students where is_active = true group by stream_id")).all()}
    return [{"id": s.id, "name": f"{classes.get(s.school_class_id)} {s.name}",
             "class_id": s.school_class_id, "learners": counts.get(s.id, 0),
             "status": done.get(s.id, "open")}
            for s in db.query(Stream).order_by(Stream.school_class_id, Stream.name)]


@router.get("/stream-roster/{stream_id}")
def stream_roster(stream_id: int, u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from sqlalchemy import text
    rows = db.execute(text(
        "select id from students where stream_id = :s and is_active = true order by full_name"),
        {"s": stream_id}).all()
    return [{"id": r[0]} for r in rows]


@router.get("/performance/{term_id}/{exam}", dependencies=[Depends(boss)])
def performance(term_id: int, exam: str, db: Session = Depends(get_db)):
    from sqlalchemy import text, inspect
    from app.models.academics_extra import ExamResult
    from app.models.people import Student
    rows = []
    if exam == "end":
        rows = [(r.student_id, r.subject_id, r.marks) for r in db.query(ExamResult).filter_by(term_id=term_id)]
    elif inspect(db.get_bind()).has_table("midterm_results"):
        rows = db.execute(text("select student_id, subject_id, marks from midterm_results "
                               "where term_id = :t and set_number = :n"), {"t": term_id, "n": int(exam)}).all()
    subjects = {s.id: s for s in db.query(Subject)}
    classes = {c.id: c for c in db.query(SchoolClass)}
    by_class, by_subject, by_learner = {}, {}, {}
    for student, sid, marks in rows:
        s = subjects.get(sid)
        if not s or s.school_class_id not in classes:
            continue
        pct = 100 * float(marks) / float(getattr(s, "full_marks", None) or 100)
        by_class.setdefault(s.school_class_id, {}).setdefault(s.name, []).append(pct)
        by_subject.setdefault(s.name, []).append(pct)
        by_learner.setdefault(student, []).append((pct, s.name, s.school_class_id))

    def stat(name, v, **extra):
        return {"name": name, "average": round(sum(v) / len(v)), "count": len(v),
                "pass": round(100 * sum(x >= 40 for x in v) / len(v)), **extra}

    ranked = []
    for cid in sorted(by_class, key=lambda i: classes[i].name):
        inside = sorted((stat(n, v) for n, v in by_class[cid].items()), key=lambda x: x["average"])
        ranked.append(stat(classes[cid].name, [x for v in by_class[cid].values() for x in v], id=cid, subjects=inside))
    learners = []
    for student, got in by_learner.items():
        average = sum(p for p, _, _ in got) / len(got)
        person = db.get(Student, student) if average < 40 else None
        if person:
            low = min(got)
            learners.append({"id": student, "name": person.full_name, "adm": person.admission_number,
                             "class": classes[low[2]].name, "average": round(average), "weakest": low[1]})
    every = [x for v in by_subject.values() for x in v]
    return {"average": round(sum(every) / len(every)) if every else None,
            "pass": round(100 * sum(x >= 40 for x in every) / len(every)) if every else None,
            "classes": ranked, "subjects": sorted((stat(n, v) for n, v in by_subject.items()), key=lambda x: x["average"]),
            "learners": sorted(learners, key=lambda x: x["average"])}


# ---- Stream-specific subject assignments (a teacher can teach a subject in only some streams) ----
class AssignmentStream(Base):
    __tablename__ = "teacher_assignment_streams"
    user_id = Column(Integer, primary_key=True)
    subject_id = Column(Integer, primary_key=True)
    stream_id = Column(Integer, primary_key=True)


def _teaches_stream(db, user_id, subject_id, stream_id):
    if not db.get(Assignment, (user_id, subject_id)):
        return False
    limits = [r.stream_id for r in db.query(AssignmentStream).filter_by(user_id=user_id, subject_id=subject_id)]
    return (not limits) or (stream_id in limits)


@router.get("/assignment-streams", dependencies=[Depends(boss)])
def assignment_streams(db: Session = Depends(get_db)):
    return [[r.user_id, r.subject_id, r.stream_id] for r in db.query(AssignmentStream)]


@router.post("/assign-streams", dependencies=[Depends(boss)])
def assign_streams(p: dict, db: Session = Depends(get_db)):
    user_id, subject_id = int(p["user_id"]), int(p["subject_id"])
    subject = db.get(Subject, subject_id)
    if not subject:
        raise HTTPException(404, "Subject not found")
    class_streams = {t.id for t in db.query(Stream).filter(Stream.school_class_id == subject.school_class_id)}
    chosen = {int(x) for x in p.get("stream_ids", [])} & class_streams
    if not db.get(Assignment, (user_id, subject_id)):
        db.add(Assignment(user_id=user_id, subject_id=subject_id))
    db.query(AssignmentStream).filter(
        AssignmentStream.user_id == user_id, AssignmentStream.subject_id == subject_id
    ).delete(synchronize_session=False)
    if chosen and chosen != class_streams:
        for sid in chosen:
            db.add(AssignmentStream(user_id=user_id, subject_id=subject_id, stream_id=sid))
    db.commit()
    return {"ok": True}


# These replace the earlier versions: the teacher of a subject can now depend on the stream.
def teacher_of(db, subject_id, stream_id=None):
    rows = (db.query(Staff, User.id).join(User, User.staff_id == Staff.id)
            .join(Assignment, Assignment.user_id == User.id)
            .filter(Assignment.subject_id == subject_id).all())
    for staff, user_id in rows:
        if stream_id is None or _teaches_stream(db, user_id, subject_id, stream_id):
            return staff
    return None


def initials(db, subject_id, stream_id=None):
    s = teacher_of(db, subject_id, stream_id)
    return "".join(w[0] for w in s.full_name.split()).upper() if s else ""


# ---- Links for class teachers: no sign-in, one secret link per stream ----
class StreamLink(Base):
    __tablename__ = "stream_links"
    stream_id = Column(Integer, primary_key=True)
    token = Column(String, unique=True, nullable=False)
    user_id = Column(Integer, nullable=False)


def _link_for(db, stream):
    import secrets
    row = db.get(StreamLink, stream.id)
    if not row:
        user = db.query(User).filter(User.username == f"link-stream-{stream.id}").first()
        if not user:
            user = User(username=f"link-stream-{stream.id}", hashed_password=hash_password(secrets.token_urlsafe(32)),
                        role=UserRole.CLASS_TEACHER)
            db.add(user)
            db.flush()
        row = StreamLink(stream_id=stream.id, token=secrets.token_urlsafe(24), user_id=user.id)
        db.add(row)
    for sub in db.query(Subject).filter(Subject.school_class_id == stream.school_class_id):
        if not db.get(Assignment, (row.user_id, sub.id)):
            db.add(Assignment(user_id=row.user_id, subject_id=sub.id))
        if not db.get(AssignmentStream, (row.user_id, sub.id, stream.id)):
            db.add(AssignmentStream(user_id=row.user_id, subject_id=sub.id, stream_id=stream.id))
    return row


@router.get("/links", dependencies=[Depends(boss)])
def stream_links(db: Session = Depends(get_db)):
    from sqlalchemy.exc import IntegrityError
    out = []
    for st in db.query(Stream).order_by(Stream.school_class_id, Stream.name):
        try:
            row = _link_for(db, st)
            db.commit()
        except IntegrityError:
            db.rollback()
            row = _link_for(db, st)
            db.commit()
        out.append({"id": st.id, "name": f"{db.get(SchoolClass, st.school_class_id).name} {st.name}", "token": row.token})
    db.commit()
    return out


@router.post("/links/{stream_id}/reset", dependencies=[Depends(boss)])
def reset_link(stream_id: int, db: Session = Depends(get_db)):
    import secrets
    row = _link_for(db, _stream_or_404(db, stream_id))
    row.token = secrets.token_urlsafe(24)
    db.get(User, row.user_id).username = f"link-stream-{stream_id}-{secrets.token_hex(3)}"  # ends the old sessions too
    db.commit()
    return {"ok": True}


@router.post("/link-login")
def link_login(p: dict, db: Session = Depends(get_db)):
    from datetime import timedelta
    from app.core.security import create_access_token
    token = p.get("token") or ""
    row = db.query(StreamLink).filter(StreamLink.token == token).first() if token else None
    if not row:
        raise HTTPException(401, "This link is no longer valid. Ask the admin for a new one.")
    user = db.get(User, row.user_id)
    return {"access_token": create_access_token({"sub": user.username}, timedelta(days=14)),
            "username": user.username, "role": user.role.value, "stream_id": row.stream_id}
