import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserResponse, RoleUpdate
from app.utils.security import hash_password

router = APIRouter(prefix="/users", tags=["users"])


def _require_approver(current_user: User):
    roles = {r.role for r in current_user.roles}
    if "approver" not in roles:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="approver ロールが必要です")


@router.get("", response_model=list[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    users = db.query(User).all()
    return [
        UserResponse(
            id=u.id,
            name=u.name,
            email=u.email,
            roles=[r.role for r in u.roles],
            created_at=u.created_at,
        )
        for u in users
    ]


@router.post("", response_model=UserResponse, status_code=201)
def create_user(
    body: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_approver(current_user)
    if db.query(User).filter(User.email == body.email).first():
        raise HTTPException(status_code=409, detail="このメールアドレスは既に使用されています")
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
        id=user.id, name=user.name, email=user.email,
        roles=[r.role for r in user.roles], created_at=user.created_at,
    )


@router.put("/{user_id}/roles", response_model=UserResponse)
def update_roles(
    user_id: str,
    body: RoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_approver(current_user)
    try:
        parsed_id = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="ユーザーが見つかりません")
    user = db.query(User).filter(User.id == parsed_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="ユーザーが見つかりません")
    db.query(UserRole).filter(UserRole.user_id == user.id).delete()
    for role in body.roles:
        db.add(UserRole(id=uuid.uuid4(), user_id=user.id, role=role))
    db.commit()
    db.refresh(user)
    return UserResponse(
        id=user.id, name=user.name, email=user.email,
        roles=[r.role for r in user.roles], created_at=user.created_at,
    )
