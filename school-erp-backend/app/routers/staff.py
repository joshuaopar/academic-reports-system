from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models.people import UserRole, Staff
from app.schemas.staff import StaffCreate, StaffOut

router = APIRouter(prefix="/staff", tags=["staff"])

admin_only = require_roles(UserRole.ADMIN, UserRole.HEAD_TEACHER)


@router.post("", response_model=StaffOut, dependencies=[Depends(admin_only)])
def create_staff(payload: StaffCreate, db: Session = Depends(get_db)):
    staff = Staff(**payload.dict())
    db.add(staff)
    db.commit()
    db.refresh(staff)
    return staff


@router.get("", response_model=List[StaffOut])
def list_staff(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return db.query(Staff).all()


# ---- Archive, restore and delete (to clear test staff) ----
from fastapi import HTTPException as _HTTPException
from sqlalchemy import inspect as _inspect, text as _text
from app.models.people import User as _User

_PROTECTED = (UserRole.ADMIN, UserRole.HEAD_TEACHER)


def _staff_or_404(db, staff_id):
    s = db.get(Staff, staff_id)
    if not s:
        raise _HTTPException(404, "Staff member not found")
    if s.role in _PROTECTED:
        raise _HTTPException(400, "Admin and head teacher accounts cannot be removed here")
    return s


def _login_of(db, staff_id):
    return db.query(_User).filter(_User.staff_id == staff_id).first()


@router.post("/{staff_id}/archive", dependencies=[Depends(admin_only)])
def archive_staff(staff_id: int, db: Session = Depends(get_db)):
    s = _staff_or_404(db, staff_id)
    s.is_active = False
    u = _login_of(db, s.id)
    if u is not None and hasattr(u, "is_active"):
        u.is_active = False
    db.commit()
    return {"ok": True}


@router.post("/{staff_id}/restore", dependencies=[Depends(admin_only)])
def restore_staff(staff_id: int, db: Session = Depends(get_db)):
    s = _staff_or_404(db, staff_id)
    s.is_active = True
    u = _login_of(db, s.id)
    if u is not None and hasattr(u, "is_active"):
        u.is_active = True
    db.commit()
    return {"ok": True}


@router.post("/{staff_id}/delete", dependencies=[Depends(admin_only)])
def delete_staff(staff_id: int, db: Session = Depends(get_db)):
    s = _staff_or_404(db, staff_id)
    if s.is_active:
        raise _HTTPException(400, "Move this person to Archived staff first, then delete them from there")
    insp = _inspect(db.get_bind())
    blockers = []
    for t in insp.get_table_names():
        if t in ("users", "staff"):
            continue
        if "staff_id" in [c["name"] for c in insp.get_columns(t)]:
            n = db.execute(_text('select count(*) from "' + t + '" where staff_id = :s'), {"s": s.id}).scalar()
            if n:
                blockers.append(t.replace("_", " "))
    if blockers:
        raise _HTTPException(400, "Cannot delete: this person has records in " + ", ".join(blockers) + ". Keep them archived instead.")
    u = _login_of(db, s.id)
    if u is not None:
        from app.routers.marks_flow import Assignment
        db.query(Assignment).filter(Assignment.user_id == u.id).delete()
        db.delete(u)
    from app.models.academic import Stream
    db.query(Stream).filter(Stream.class_teacher_id == s.id).update({"class_teacher_id": None})
    db.delete(s)
    db.commit()
    return {"ok": True}
