import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, DateTime, ForeignKey, Integer, Text, Uuid
from sqlalchemy.types import JSON
from sqlalchemy.orm import relationship

from app.database import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    doc_type = Column(String(50), nullable=False)  # estimate / report
    title = Column(String(500), nullable=False)
    status = Column(String(50), nullable=False, default="draft")
    created_by = Column(Uuid, ForeignKey("users.id"), nullable=False)
    reviewer_id = Column(Uuid, ForeignKey("users.id"), nullable=True)
    approver_id = Column(Uuid, ForeignKey("users.id"), nullable=True)
    form_data = Column(JSON, nullable=False, default=dict)
    pdf_path = Column(String(500), nullable=True)
    revision = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), onupdate=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False)

    creator = relationship("User", foreign_keys=[created_by], back_populates="created_documents")
    reviewer = relationship("User", foreign_keys=[reviewer_id], back_populates="reviewed_documents")
    approver = relationship("User", foreign_keys=[approver_id], back_populates="approved_documents")
    approval_histories = relationship(
        "ApprovalHistory", back_populates="document", cascade="all, delete-orphan",
        order_by="ApprovalHistory.acted_at"
    )
    notifications = relationship(
        "Notification", back_populates="document", cascade="all, delete-orphan"
    )
