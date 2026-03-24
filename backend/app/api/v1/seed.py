"""
開発・E2Eテスト用シードエンドポイント。

ENV=production または ENV=staging では 404 を返す。
初回の approver ユーザーを認証なしで作成するためだけに使用する。
本番環境では必ず ENV=production を設定すること。
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.config import settings
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserResponse
from app.utils.security import hash_password

router = APIRouter(prefix="/seed", tags=["seed"])


@router.post("", response_model=UserResponse, status_code=201)
def seed_user(body: UserCreate, db: Session = Depends(get_db)):
    if settings.ENV in ("production", "staging"):
        raise HTTPException(status_code=404, detail="Not found")

    existing = db.query(User).filter(User.email == body.email).first()
    if existing:
        return UserResponse(
            id=existing.id,
            name=existing.name,
            email=existing.email,
            roles=[r.role for r in existing.roles],
            created_at=existing.created_at,
        )

    user = User(
        id=uuid.uuid4(),
        name=body.name,
        email=body.email,
        password_hash=hash_password(body.password),
    )
    db.add(user)
    db.flush()
    for role in body.roles:
        db.add(UserRole(id=uuid.uuid4(), user_id=user.id, role=role))
    db.commit()
    db.refresh(user)
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        roles=[r.role for r in user.roles],
        created_at=user.created_at,
    )
