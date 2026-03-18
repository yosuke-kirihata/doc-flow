from datetime import datetime
from typing import List
from uuid import UUID

from pydantic import BaseModel


class UserCreate(BaseModel):
    name: str
    email: str
    password: str
    roles: List[str]  # list of role strings: creator / reviewer / approver


class UserResponse(BaseModel):
    id: UUID
    name: str
    email: str
    roles: List[str]
    created_at: datetime

    class Config:
        from_attributes = True


class RoleUpdate(BaseModel):
    roles: List[str]
