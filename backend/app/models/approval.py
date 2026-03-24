import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Uuid
from sqlalchemy.orm import relationship

from app.database import Base


class ApprovalHistory(Base):
    __tablename__ = "approval_histories"

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    document_id = Column(
        Uuid, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False
    )
    actor_id = Column(Uuid, ForeignKey("users.id"), nullable=False)
    action = Column(
        String(50), nullable=False
    )  # submit / review_approve / review_reject / final_approve / final_reject / self_review / revision_request
    comment = Column(Text, nullable=True)
    acted_at = Column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False)

    document = relationship("Document", back_populates="approval_histories")
    actor = relationship("User", back_populates="approval_histories")
