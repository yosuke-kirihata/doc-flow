from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

Base = declarative_base()

# engine と SessionLocal はアプリ起動時に init_db() で初期化する
# （テスト時は conftest.py で override_get_db() を DI に注入する）
engine = None
SessionLocal = None


def init_db(database_url: str) -> None:
    global engine, SessionLocal
    connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
    engine = create_engine(database_url, pool_pre_ping=True, connect_args=connect_args)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    if SessionLocal is None:
        raise RuntimeError("init_db() が呼ばれていません")
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
