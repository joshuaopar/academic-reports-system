from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import Column, Integer, String, Date
from sqlalchemy.orm import Session
from app.core.database import Base, get_db
from app.core.deps import get_current_user, require_roles
from app.models.academic import AcademicYear, Term
from app.models.people import UserRole

router = APIRouter(prefix="/calendar", tags=["calendar"])
boss = require_roles(UserRole.ADMIN, UserRole.HEAD_TEACHER)

def show(db):
    return [{"id": y.id, "year": y.year, "is_current": bool(y.is_current),
             "terms": [{"id": t.id, "name": t.name, "start_date": str(t.start_date) if t.start_date else None,
                        "end_date": str(t.end_date) if t.end_date else None, "is_current": bool(t.is_current)}
                       for t in sorted(y.terms, key=lambda t: t.name)]}
            for y in db.query(AcademicYear).order_by(AcademicYear.year.desc())]

@router.get("")
def calendar(db: Session = Depends(get_db), u=Depends(get_current_user)):
    return show(db)

@router.post("/year", dependencies=[Depends(boss)])
def add_year(p: dict, db: Session = Depends(get_db)):
    year = int(p.get("year") or 0)
    if not 2000 <= year <= 2100 or db.query(AcademicYear).filter_by(year=year).first():
        raise HTTPException(400, "Enter a new year, for example 2027")
    y = AcademicYear(year=year, is_current=False)
    db.add(y)
    db.flush()
    db.add_all([Term(academic_year_id=y.id, name=f"Term {n}", is_current=False) for n in (1, 2, 3)])
    db.commit()
    return {"ok": True}

@router.put("/term/{term_id}", dependencies=[Depends(boss)])
@router.post("/term/{term_id}", dependencies=[Depends(boss)])
def set_dates(term_id: int, p: dict, db: Session = Depends(get_db)):
    t = db.get(Term, term_id)
    if not t:
        raise HTTPException(404, "Term not found")
    try:
        start = date.fromisoformat(p["start_date"]) if p.get("start_date") else None
        end = date.fromisoformat(p["end_date"]) if p.get("end_date") else None
    except ValueError:
        raise HTTPException(400, "Use a valid date")
    if start and end and end < start:
        raise HTTPException(400, "The term cannot end before it starts")
    t.start_date, t.end_date = start, end
    db.commit()
    return {"ok": True}

@router.post("/current/{term_id}", dependencies=[Depends(boss)])
def make_current(term_id: int, db: Session = Depends(get_db)):
    t = db.get(Term, term_id)
    if not t:
        raise HTTPException(404, "Term not found")
    db.query(Term).update({Term.is_current: False})
    db.query(AcademicYear).update({AcademicYear.is_current: False})
    t.is_current = True
    t.academic_year.is_current = True
    db.commit()
    return {"ok": True}


class CalendarEvent(Base):
    __tablename__ = "calendar_events"
    id = Column(Integer, primary_key=True)
    day = Column(Date, nullable=False, index=True)
    title = Column(String, nullable=False)
    kind = Column(String, default="event")

@router.get("/events")
def events(db: Session = Depends(get_db), u=Depends(get_current_user)):
    return [{"id": e.id, "day": str(e.day), "title": e.title, "kind": e.kind}
            for e in db.query(CalendarEvent).order_by(CalendarEvent.day)]

@router.post("/events", dependencies=[Depends(boss)])
def add_event(p: dict, db: Session = Depends(get_db)):
    title = (p.get("title") or "").strip()
    try:
        day = date.fromisoformat(p.get("day") or "")
    except ValueError:
        raise HTTPException(400, "Choose a date")
    if not title:
        raise HTTPException(400, "Type what is happening on this day")
    kind = p.get("kind") if p.get("kind") in ("holiday", "exam", "event", "school") else "event"
    db.add(CalendarEvent(day=day, title=title[:80], kind=kind))
    db.commit()
    return {"ok": True}

@router.post("/events/{event_id}/delete", dependencies=[Depends(boss)])
def delete_event(event_id: int, db: Session = Depends(get_db)):
    e = db.get(CalendarEvent, event_id)
    if e:
        db.delete(e)
        db.commit()
    return {"ok": True}
