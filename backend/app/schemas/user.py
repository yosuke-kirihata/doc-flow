from datetime import datetime
from typing import List, Literal
from uuid import UUID

from pydantic import BaseModel

Role = Literal["creator", "reviewer", "approver"]


class UserCreate(BaseModel):
    name: str
    email: str
    password: str
    roles: List[Role]


class PublicUserResponse(BaseModel):
    id: UUID
    name: str
    roles: List[str]

    class Config:
        from_attributes = True


class UserResponse(BaseModel):
    id: UUID
    name: str
    email: str
    roles: List[str]
    created_at: datetime

    class Config:
        from_attributes = True


class RoleUpdate(BaseModel):
    roles: List[Role]
