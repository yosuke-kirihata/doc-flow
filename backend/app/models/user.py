import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, DateTime, ForeignKey, UniqueConstraint, Uuid
from sqlalchemy.orm import relationship

from app.database import Base


def _utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=_utcnow, nullable=False)

    roles = relationship("UserRole", back_populates="user", cascade="all, delete-orphan")
    created_documents = relationship(
        "Document", foreign_keys="Document.created_by", back_populates="creator"
    )
    reviewed_documents = relationship(
        "Document", foreign_keys="Document.reviewer_id", back_populates="reviewer"
    )
    approved_documents = relationship(
        "Document", foreign_keys="Document.approver_id", back_populates="approver"
    )
    approval_histories = relationship("ApprovalHistory", back_populates="actor")
    notifications = relationship("Notification", back_populates="user")


class UserRole(Base):
    __tablename__ = "user_roles"
    __table_args__ = (UniqueConstraint("user_id", "role", name="uq_user_role"),)

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    role = Column(String(50), nullable=False)  # creator / reviewer / approver

    user = relationship("User", back_populates="roles")
