from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Session
from app.core.database import Base, get_db
from app.core.deps import require_roles
from app.models.people import User, UserRole


class InventoryItem(Base):
    __tablename__ = "inventory_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False, default="Other")
    unit = Column(String, nullable=False, default="pieces")
    quantity = Column(Float, nullable=False, default=0)
    reorder_level = Column(Float, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class InventoryMovement(Base):
    __tablename__ = "inventory_movements"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("inventory_items.id"), nullable=False, index=True)
    kind = Column(String, nullable=False)  # in or out
    quantity = Column(Float, nullable=False)
    balance_after = Column(Float, nullable=False)
    note = Column(String, nullable=True)
    by_user = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


router = APIRouter(prefix="/inventory", tags=["inventory"])
store_roles = require_roles(UserRole.ADMIN, UserRole.HEAD_TEACHER, UserRole.BURSAR)


def _num(p, key, default=0.0):
    raw = p.get(key, default)
    if raw is None or raw == "":
        raw = default
    try:
        v = float(raw)
    except (TypeError, ValueError):
        raise HTTPException(400, key.replace("_", " ").capitalize() + " must be a number")
    if v < 0:
        raise HTTPException(400, key.replace("_", " ").capitalize() + " cannot be negative")
    return round(v, 3)


def _fmt(n):
    return "%g" % round(n, 3)


def _out(i):
    out = i.quantity <= 0
    return {
        "id": i.id, "name": i.name, "category": i.category, "unit": i.unit,
        "quantity": i.quantity, "reorder_level": i.reorder_level,
        "out": out,
        "low": (not out) and i.reorder_level > 0 and i.quantity <= i.reorder_level,
    }


def _move(db, item, kind, qty, note, who):
    item.quantity = round(item.quantity + (qty if kind == "in" else -qty), 3)
    db.add(InventoryMovement(item_id=item.id, kind=kind, quantity=qty,
                             balance_after=item.quantity, note=note or None, by_user=who))


@router.get("/items")
def list_items(u: User = Depends(store_roles), db: Session = Depends(get_db)):
    rows = (db.query(InventoryItem).filter(InventoryItem.is_active.is_(True))
            .order_by(InventoryItem.category, InventoryItem.name).all())
    return [_out(i) for i in rows]


@router.post("/items")
def create_item(p: dict, u: User = Depends(store_roles), db: Session = Depends(get_db)):
    name = str(p.get("name", "")).strip()
    if not name:
        raise HTTPException(400, "Enter the item name")
    if (db.query(InventoryItem)
            .filter(func.lower(InventoryItem.name) == name.lower(), InventoryItem.is_active.is_(True)).first()):
        raise HTTPException(400, "That item already exists. Use Stock in to add more.")
    item = InventoryItem(
        name=name,
        category=str(p.get("category", "")).strip() or "Other",
        unit=str(p.get("unit", "")).strip() or "pieces",
        quantity=0,
        reorder_level=_num(p, "reorder_level"),
    )
    db.add(item)
    db.flush()
    opening = _num(p, "quantity")
    if opening > 0:
        _move(db, item, "in", opening, "Opening stock", u.username)
    db.commit()
    db.refresh(item)
    return _out(item)


@router.patch("/items/{item_id}")
def edit_item(item_id: int, p: dict, u: User = Depends(store_roles), db: Session = Depends(get_db)):
    item = db.get(InventoryItem, item_id)
    if not item or not item.is_active:
        raise HTTPException(404, "Item not found")
    if "name" in p:
        name = str(p["name"]).strip()
        if not name:
            raise HTTPException(400, "Enter the item name")
        item.name = name
    if "category" in p:
        item.category = str(p["category"]).strip() or "Other"
    if "unit" in p:
        item.unit = str(p["unit"]).strip() or "pieces"
    if "reorder_level" in p:
        item.reorder_level = _num(p, "reorder_level")
    if p.get("is_active") is False:
        item.is_active = False
    db.commit()
    db.refresh(item)
    return _out(item)


@router.post("/items/{item_id}/move")
def move_stock(item_id: int, p: dict, u: User = Depends(store_roles), db: Session = Depends(get_db)):
    item = db.get(InventoryItem, item_id)
    if not item or not item.is_active:
        raise HTTPException(404, "Item not found")
    kind = p.get("kind")
    if kind not in ("in", "out"):
        raise HTTPException(400, "Choose stock in or stock out")
    qty = _num(p, "quantity")
    if qty <= 0:
        raise HTTPException(400, "Enter a quantity above zero")
    if kind == "out" and qty > item.quantity:
        raise HTTPException(400, "Only " + _fmt(item.quantity) + " " + item.unit + " in stock")
    _move(db, item, kind, qty, str(p.get("note", "")).strip(), u.username)
    db.commit()
    db.refresh(item)
    return _out(item)


@router.get("/items/{item_id}/history")
def item_history(item_id: int, u: User = Depends(store_roles), db: Session = Depends(get_db)):
    rows = (db.query(InventoryMovement).filter(InventoryMovement.item_id == item_id)
            .order_by(InventoryMovement.id.desc()).limit(100).all())
    return [{"id": m.id, "kind": m.kind, "quantity": m.quantity, "balance_after": m.balance_after,
             "note": m.note, "by": m.by_user,
             "created_at": m.created_at.isoformat() + "Z" if m.created_at else None} for m in rows]
