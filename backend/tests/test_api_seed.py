"""
シードエンドポイントの統合テスト

POST /api/seed
"""
import pytest
from tests.conftest import create_user


class TestSeedUser:
    def test_creates_user_successfully(self, client):
        resp = client.post(
            "/api/seed",
            json={"name": "Admin", "email": "admin@test.com", "password": "pass", "roles": ["approver"]},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["email"] == "admin@test.com"
        assert data["roles"] == ["approver"]

    def test_existing_email_returns_existing_user(self, client):
        client.post(
            "/api/seed",
            json={"name": "Admin", "email": "admin@test.com", "password": "pass", "roles": ["approver"]},
        )
        resp = client.post(
            "/api/seed",
            json={"name": "Admin2", "email": "admin@test.com", "password": "other", "roles": ["creator"]},
        )
        assert resp.status_code == 201
        assert resp.json()["name"] == "Admin"  # 既存ユーザーをそのまま返す

    def test_invalid_role_returns_422(self, client):
        resp = client.post(
            "/api/seed",
            json={"name": "Admin", "email": "admin@test.com", "password": "pass", "roles": ["superadmin"]},
        )
        assert resp.status_code == 422

    def test_multiple_roles(self, client):
        resp = client.post(
            "/api/seed",
            json={
                "name": "Multi",
                "email": "multi@test.com",
                "password": "pass",
                "roles": ["creator", "reviewer", "approver"],
            },
        )
        assert resp.status_code == 201
        assert set(resp.json()["roles"]) == {"creator", "reviewer", "approver"}
