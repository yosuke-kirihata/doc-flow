"""
ユーザー管理 API の統合テスト

GET  /api/users
POST /api/users
PUT  /api/users/:id/roles
"""
import pytest
from tests.conftest import create_user, login, auth_header


class TestListUsers:
    def test_any_authenticated_user_can_list(self, client):
        create_user(client, "Creator", "creator@test.com", "pass", ["creator"])
        token = login(client, "creator@test.com", "pass")
        resp = client.get("/api/users", headers=auth_header(token))
        assert resp.status_code == 200
        assert isinstance(resp.json(), list)

    def test_unauthenticated_returns_401(self, client):
        resp = client.get("/api/users")
        assert resp.status_code == 401

    def test_list_does_not_expose_email(self, client):
        create_user(client, "Creator", "creator@test.com", "pass", ["creator"])
        token = login(client, "creator@test.com", "pass")
        resp = client.get("/api/users", headers=auth_header(token))
        assert resp.status_code == 200
        for user in resp.json():
            assert "email" not in user


class TestCreateUser:
    def test_approver_can_create_user(self, client):
        create_user(client, "Admin", "admin@test.com", "pass", ["approver"])
        token = login(client, "admin@test.com", "pass")
        resp = client.post(
            "/api/users",
            headers=auth_header(token),
            json={"name": "New", "email": "new@test.com", "password": "pass", "roles": ["creator"]},
        )
        assert resp.status_code == 201
        assert resp.json()["email"] == "new@test.com"
        assert resp.json()["roles"] == ["creator"]

    def test_non_approver_gets_403(self, client):
        create_user(client, "Creator", "creator@test.com", "pass", ["creator"])
        token = login(client, "creator@test.com", "pass")
        resp = client.post(
            "/api/users",
            headers=auth_header(token),
            json={"name": "New", "email": "new@test.com", "password": "pass", "roles": ["creator"]},
        )
        assert resp.status_code == 403

    def test_duplicate_email_returns_409(self, client):
        create_user(client, "Admin", "admin@test.com", "pass", ["approver"])
        create_user(client, "Existing", "existing@test.com", "pass", ["creator"])
        token = login(client, "admin@test.com", "pass")
        resp = client.post(
            "/api/users",
            headers=auth_header(token),
            json={"name": "Dup", "email": "existing@test.com", "password": "pass", "roles": ["creator"]},
        )
        assert resp.status_code == 409

    def test_invalid_role_returns_422(self, client):
        create_user(client, "Admin", "admin@test.com", "pass", ["approver"])
        token = login(client, "admin@test.com", "pass")
        resp = client.post(
            "/api/users",
            headers=auth_header(token),
            json={"name": "New", "email": "new@test.com", "password": "pass", "roles": ["superadmin"]},
        )
        assert resp.status_code == 422


class TestUpdateRoles:
    def test_approver_can_update_roles(self, client):
        create_user(client, "Admin", "admin@test.com", "pass", ["approver"])
        target_id = create_user(client, "Target", "target@test.com", "pass", ["creator"])
        token = login(client, "admin@test.com", "pass")
        resp = client.put(
            f"/api/users/{target_id}/roles",
            headers=auth_header(token),
            json={"roles": ["creator", "reviewer"]},
        )
        assert resp.status_code == 200
        assert set(resp.json()["roles"]) == {"creator", "reviewer"}

    def test_non_approver_gets_403(self, client):
        creator_id = create_user(client, "Creator", "creator@test.com", "pass", ["creator"])
        target_id = create_user(client, "Target", "target@test.com", "pass", ["creator"])
        token = login(client, "creator@test.com", "pass")
        resp = client.put(
            f"/api/users/{target_id}/roles",
            headers=auth_header(token),
            json={"roles": ["creator", "reviewer"]},
        )
        assert resp.status_code == 403

    def test_unknown_user_returns_404(self, client):
        create_user(client, "Admin", "admin@test.com", "pass", ["approver"])
        token = login(client, "admin@test.com", "pass")
        resp = client.put(
            "/api/users/00000000-0000-0000-0000-000000000000/roles",
            headers=auth_header(token),
            json={"roles": ["creator"]},
        )
        assert resp.status_code == 404
