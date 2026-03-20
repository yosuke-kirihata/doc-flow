from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, init_db
from app.api.v1 import auth, documents, notifications, users, seed

app = FastAPI(title="DocFlow API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://frontend:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(documents.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(seed.router, prefix="/api")


@app.on_event("startup")
def startup():
    import app.database as _db
    # テスト時は conftest.py が事前に init_db() を呼ぶため、既に初期化済みならスキップ
    if _db.engine is None:
        init_db(settings.DATABASE_URL)
    from app.models import user, document, approval, notification  # noqa: F401
    Base.metadata.create_all(bind=_db.engine)
