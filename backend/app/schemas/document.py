from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, field_validator


class DocumentCreate(BaseModel):
    title: str
    description: Optional[str] = None
    reviewer_id: Optional[UUID] = None
    approver_id: Optional[UUID] = None


class DocumentUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    reviewer_id: Optional[UUID] = None
    approver_id: Optional[UUID] = None


class AttachmentResponse(BaseModel):
    id: UUID
    file_name: str
    file_size: int
    mime_type: str
    uploaded_by: UUID
    created_at: datetime

    class Config:
        from_attributes = True


class ApprovalHistoryResponse(BaseModel):
    id: UUID
    actor_id: UUID
    actor_name: str
    action: str
    comment: Optional[str] = None
    acted_at: datetime

    class Config:
        from_attributes = True


class DocumentResponse(BaseModel):
    id: UUID
    title: str
    description: Optional[str] = None
    status: str
    created_by: UUID
    reviewer_id: Optional[UUID] = None
    approver_id: Optional[UUID] = None
    revision: int
    created_at: datetime
    updated_at: datetime
    attachments: List[AttachmentResponse] = []
    approval_histories: List[ApprovalHistoryResponse] = []
    creator_name: Optional[str] = None
    reviewer_name: Optional[str] = None
    approver_name: Optional[str] = None

    class Config:
        from_attributes = True


class RejectRequest(BaseModel):
    comment: str

    @field_validator("comment")
    @classmethod
    def comment_must_not_be_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("差し戻しコメントは必須です")
        return v.strip()


class ReviseRequest(BaseModel):
    comment: str

    @field_validator("comment")
    @classmethod
    def comment_must_not_be_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("修正申請コメントは必須です")
        return v.strip()
