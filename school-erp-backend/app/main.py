import os
from fastapi import FastAPI, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import Base, engine
from app.core.deps import get_current_user
from app.models.people import User
from app.routers import auth, academic, student, attendance, finance, academics_extra, boarding, library, payroll, staff, scholastic, communication, leave_request, vote_head, reconciliation, discount, dunning, finance_reports
from app import models

app = FastAPI(title="School ERP API")
from app.routers import marks_flow
app.include_router(marks_flow.router)
from app.routers import photos
app.include_router(photos.router)
from app.routers import calendar as school_calendar
app.include_router(school_calendar.router)
from app.routers import inventory
app.include_router(inventory.router)
os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
app.include_router(auth.router)
app.include_router(academic.router)
app.include_router(student.router)
app.include_router(attendance.router)
app.include_router(finance.router)
app.include_router(academics_extra.router)
app.include_router(boarding.router)
app.include_router(library.router)
app.include_router(payroll.router)
app.include_router(staff.router)
app.include_router(scholastic.router)
app.include_router(communication.router)
app.include_router(leave_request.router)
app.include_router(vote_head.router)
app.include_router(reconciliation.router)
app.include_router(discount.router)
app.include_router(dunning.router)
app.include_router(finance_reports.router)
from app.routers import promotion
app.include_router(promotion.router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    seed_admin()
    seed_structure()
    fix_sequences()
    from app.routers.promotion import run_auto
    run_auto()


def ensure_schema():
    from sqlalchemy import text, inspect
    with engine.begin() as conn:
        conn.execute(text(
            "create table if not exists midterm_results ("
            "student_id integer not null, subject_id integer not null, term_id integer not null, "
            "set_number integer not null check (set_number in (1,2)), marks numeric(5,2) not null, "
            "unique (student_id, subject_id, term_id, set_number))"))
    if "full_marks" not in {c["name"] for c in inspect(engine).get_columns("subjects")}:
        with engine.begin() as conn:
            conn.execute(text("alter table subjects add column full_marks integer default 100"))


def seed_admin():
    from app.core.database import SessionLocal
    from app.core.security import hash_password
    from app.models.people import UserRole
    password = os.getenv("ADMIN_PASSWORD", "")
    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            if len(password) < 10:
                print("No users yet. Set ADMIN_PASSWORD (10 or more characters) in Render, then redeploy.")
                return
            db.add(User(username=os.getenv("ADMIN_USERNAME", "admin"), hashed_password=hash_password(password), role=UserRole.ADMIN))
            db.commit()
            print("Admin account created.")
    finally:
        db.close()


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/me")
def read_current_user(current_user: User = Depends(get_current_user)):
    return {"username": current_user.username, "role": current_user.role.value}


def seed_structure():
    import json
    from sqlalchemy import text
    path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "seed_data.json")
    if not os.path.exists(path):
        return
    with engine.begin() as conn:
        if conn.execute(text("select count(*) from school_classes")).scalar():
            return
        data = json.load(open(path))
        for table in ("school_classes", "streams", "subjects"):
            for row in data.get(table, []):
                cols = ", ".join(row)
                marks = ", ".join(":" + c for c in row)
                conn.execute(text(f"insert into {table} ({cols}) values ({marks})"), row)
    print("School structure loaded.")


def fix_sequences():
    """Postgres only: after rows were inserted with fixed ids, move each id counter past them."""
    from sqlalchemy import text
    if engine.dialect.name != "postgresql":
        return
    for table in Base.metadata.sorted_tables:
        if "id" not in table.c:
            continue
        try:
            with engine.begin() as conn:
                conn.execute(text(
                    f"select setval(pg_get_serial_sequence('\"{table.name}\"', 'id'), coalesce((select max(id) from \"{table.name}\"), 1))"))
        except Exception:
            pass
