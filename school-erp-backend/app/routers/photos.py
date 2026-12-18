import secrets
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import Column, Integer, String, LargeBinary
from sqlalchemy.orm import Session
from app.core.database import Base, get_db

router = APIRouter(tags=["photos"])


class StudentPhoto(Base):
    __tablename__ = "student_photos"
    student_id = Column(Integer, primary_key=True)
    token = Column(String, unique=True, nullable=False, index=True)
    content_type = Column(String, nullable=False)
    data = Column(LargeBinary, nullable=False)


TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


def _is_image(d: bytes) -> bool:
    return d[:3] == b"\xff\xd8\xff" or d[:8] == b"\x89PNG\r\n\x1a\n" or (d[:4] == b"RIFF" and d[8:12] == b"WEBP")


def save_photo(db: Session, student_id: int, data: bytes, ext: str) -> str:
    if len(data) > 3 * 1024 * 1024:
        raise HTTPException(400, "The photo is too large (3 MB at most)")
    if not _is_image(data):
        raise HTTPException(400, "That file is not a picture")
    token = secrets.token_hex(12)
    row = db.get(StudentPhoto, student_id)
    if row:
        row.token, row.content_type, row.data = token, TYPES.get(ext, "image/jpeg"), data
    else:
        db.add(StudentPhoto(student_id=student_id, token=token, content_type=TYPES.get(ext, "image/jpeg"), data=data))
    return f"/photos/{token}"


@router.get("/photos/{token}")
def get_photo(token: str, db: Session = Depends(get_db)):
    row = db.query(StudentPhoto).filter(StudentPhoto.token == token).first()
    if not row:
        raise HTTPException(404, "Not found")
    return Response(content=row.data, media_type=row.content_type,
                    headers={"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"})
