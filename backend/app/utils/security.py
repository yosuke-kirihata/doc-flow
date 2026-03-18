"""認証ユーティリティ: パスワードハッシュ、JWT 生成・検証"""
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from jose import JWTError, jwt, ExpiredSignatureError

# テスト・開発用のデフォルト値（本番は環境変数で上書き）
_SECRET_KEY = "dev-secret-key-change-in-production"
_ALGORITHM = "HS256"
_DEFAULT_EXPIRES_MINUTES = 480


class TokenError(Exception):
    pass


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def create_access_token(
    user_id: str,
    expires_minutes: int = _DEFAULT_EXPIRES_MINUTES,
    secret_key: str = _SECRET_KEY,
) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)
    payload = {"sub": user_id, "exp": expire}
    return jwt.encode(payload, secret_key, algorithm=_ALGORITHM)


def decode_access_token(token: str, secret_key: str = _SECRET_KEY) -> dict:
    try:
        return jwt.decode(token, secret_key, algorithms=[_ALGORITHM])
    except ExpiredSignatureError:
        raise TokenError("Token has expired")
    except JWTError as e:
        raise TokenError(f"Invalid token: {e}")
