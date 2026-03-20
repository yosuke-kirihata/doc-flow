"""
認証 API の統合テスト（TDD）

POST /api/auth/login
"""
import pytest
from tests.conftest import create_user, login, auth_header


class TestLogin:
    def test_login_with_valid_credentials(self, client):
        create_user(client, "Alice", "alice@example.com", "pass1234", ["creator"])
        token = login(client, "alice@example.com", "pass1234")
        assert token is not None and len(token) > 0

    def test_login_returns_bearer_token_type(self, client):
        create_user(client, "Alice", "alice@example.com", "pass1234", ["creator"])
        resp = client.post("/api/auth/login", json={"email": "alice@example.com", "password": "pass1234"})
        assert resp.json()["token_type"] == "bearer"

    def test_login_with_wrong_password_returns_401(self, client):
        create_user(client, "Alice", "alice@example.com", "pass1234", ["creator"])
        resp = client.post("/api/auth/login", json={"email": "alice@example.com", "password": "wrong"})
        assert resp.status_code == 401

    def test_login_with_unknown_email_returns_401(self, client):
        resp = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "pass"})
        assert resp.status_code == 401

    def test_unauthenticated_request_returns_401(self, client):
        resp = client.get("/api/documents")
        assert resp.status_code == 401


class TestMe:
    def test_get_me_returns_current_user(self, client):
        user_id = create_user(client, "Alice", "alice@test.com", "pass", ["creator", "reviewer"])
        token = login(client, "alice@test.com", "pass")
        resp = client.get("/api/auth/me", headers=auth_header(token))
        assert resp.status_code == 200
        data = resp.json()
        assert data["email"] == "alice@test.com"
        assert data["name"] == "Alice"
        assert set(data["roles"]) == {"creator", "reviewer"}

    def test_get_me_requires_auth(self, client):
        resp = client.get("/api/auth/me")
        assert resp.status_code == 401
