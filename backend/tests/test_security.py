"""
認証ユーティリティのユニットテスト（TDD）
"""
import pytest
import time

from app.utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
    TokenError,
)


class TestPasswordHashing:
    def test_hash_password_returns_different_string(self):
        hashed = hash_password("secret123")
        assert hashed != "secret123"

    def test_verify_correct_password(self):
        hashed = hash_password("secret123")
        assert verify_password("secret123", hashed) is True

    def test_verify_wrong_password(self):
        hashed = hash_password("secret123")
        assert verify_password("wrong", hashed) is False

    def test_same_password_produces_different_hashes(self):
        """bcrypt はソルトが異なるため同じパスワードでも異なるハッシュ値になる"""
        hash1 = hash_password("secret")
        hash2 = hash_password("secret")
        assert hash1 != hash2


class TestJWT:
    def test_create_and_decode_token(self):
        token = create_access_token(user_id="user-123")
        payload = decode_access_token(token)
        assert payload["sub"] == "user-123"

    def test_decode_invalid_token_raises_error(self):
        with pytest.raises(TokenError):
            decode_access_token("invalid.token.here")

    def test_decode_tampered_token_raises_error(self):
        token = create_access_token(user_id="user-123")
        tampered = token[:-5] + "XXXXX"
        with pytest.raises(TokenError):
            decode_access_token(tampered)

    def test_expired_token_raises_error(self):
        token = create_access_token(user_id="user-123", expires_minutes=-1)
        with pytest.raises(TokenError, match="expired"):
            decode_access_token(token)
