"""
テスト共通フィクスチャ

SQLite in-memory DB を使い、PostgreSQL に依存せず統合テストを実行する。
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# StaticPool で全接続が同一のインメモリ DB を共有する（SQLite :memory: のテスト標準パターン）
SQLITE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLITE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# app.database.engine もこのエンジンに差し替えてから app.main をインポートする
import app.database as _app_db
_app_db.engine = engine
_app_db.SessionLocal = TestingSessionLocal

from app.database import Base, get_db
from app.main import app
from app.models import user as user_models  # noqa: F401 – テーブル登録のためインポート
from app.models import document as doc_models  # noqa: F401
from app.models import attachment as attachment_models  # noqa: F401
from app.models import approval as approval_models  # noqa: F401
from app.models import notification as notif_models  # noqa: F401


@pytest.fixture(autouse=True)
def reset_db():
    """各テスト前後にテーブルを再作成してデータをリセットする"""
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def client():
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# よく使うヘルパー
# ---------------------------------------------------------------------------

def create_user(client, name, email, password, roles):
    """テスト用ユーザーを作成し、ユーザー情報を返す"""
    # 管理者（approver）がいない場合はシードで直接作成する
    db = TestingSessionLocal()
    from app.models.user import User, UserRole
    from app.utils.security import hash_password
    import uuid

    user = User(
        id=uuid.uuid4(),
        name=name,
        email=email,
        password_hash=hash_password(password),
    )
    db.add(user)
    db.flush()
    for role in roles:
        db.add(UserRole(id=uuid.uuid4(), user_id=user.id, role=role))
    db.commit()
    db.refresh(user)
    user_id = str(user.id)
    db.close()
    return user_id


def login(client, email, password) -> str:
    """ログインしてアクセストークンを返す"""
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.json()
    return resp.json()["access_token"]


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}
