"""
書類・承認フロー API の統合テスト（TDD）

仕様書のユーザーストーリーに基づく Happy Path + エラーケース。
"""
import pytest
from tests.conftest import create_user, login, auth_header


@pytest.fixture
def users(client):
    """テスト用ユーザーセット（creator / reviewer / approver）"""
    creator_id = create_user(client, "Creator", "creator@example.com", "pass", ["creator"])
    reviewer_id = create_user(client, "Reviewer", "reviewer@example.com", "pass", ["reviewer"])
    approver_id = create_user(client, "Approver", "approver@example.com", "pass", ["approver"])
    dual_id = create_user(client, "Dual", "dual@example.com", "pass", ["creator", "reviewer"])
    return {
        "creator_id": creator_id,
        "reviewer_id": reviewer_id,
        "approver_id": approver_id,
        "dual_id": dual_id,
        "creator_token": login(client, "creator@example.com", "pass"),
        "reviewer_token": login(client, "reviewer@example.com", "pass"),
        "approver_token": login(client, "approver@example.com", "pass"),
        "dual_token": login(client, "dual@example.com", "pass"),
    }


def create_doc(client, token, reviewer_id, approver_id):
    resp = client.post(
        "/api/documents",
        json={
            "doc_type": "estimate",
            "title": "テスト見積書",
            "form_data": {"items": ["作業A"]},
            "reviewer_id": reviewer_id,
            "approver_id": approver_id,
        },
        headers=auth_header(token),
    )
    assert resp.status_code == 201, resp.json()
    return resp.json()


# ---------------------------------------------------------------------------
# 書類作成（US-C01, US-C02）
# ---------------------------------------------------------------------------

class TestDocumentCreate:
    def test_creator_can_create_document(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        assert doc["status"] == "draft"
        assert doc["doc_type"] == "estimate"
        assert doc["title"] == "テスト見積書"
        assert doc["revision"] == 0

    def test_created_document_belongs_to_creator(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        assert doc["created_by"] == users["creator_id"]

    def test_document_list_returns_own_documents(self, client, users):
        create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        resp = client.get("/api/documents", headers=auth_header(users["creator_token"]))
        assert resp.status_code == 200
        assert len(resp.json()) >= 1


# ---------------------------------------------------------------------------
# 書類更新（draft / rejected のみ可）
# ---------------------------------------------------------------------------

class TestDocumentUpdate:
    def test_creator_can_update_draft(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        resp = client.put(
            f"/api/documents/{doc['id']}",
            json={"title": "修正後タイトル"},
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 200
        assert resp.json()["title"] == "修正後タイトル"

    def test_cannot_update_reviewing_document(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        # 提出して reviewing に
        client.post(f"/api/documents/{doc['id']}/submit", headers=auth_header(users["creator_token"]))
        resp = client.put(
            f"/api/documents/{doc['id']}",
            json={"title": "変更できないはず"},
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 403

    def test_cannot_update_approved_document(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        # フルフロー
        client.post(f"/api/documents/{doc['id']}/submit", headers=auth_header(users["creator_token"]))
        client.post(f"/api/documents/{doc['id']}/review/approve", headers=auth_header(users["reviewer_token"]))
        client.post(f"/api/documents/{doc['id']}/approve", headers=auth_header(users["approver_token"]))
        resp = client.put(
            f"/api/documents/{doc['id']}",
            json={"title": "変更できないはず"},
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 403


# ---------------------------------------------------------------------------
# 承認フロー Happy Path（US-C04 → US-R03 → US-A02）
# ---------------------------------------------------------------------------

class TestApprovalFlow:
    def test_full_approval_flow(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        doc_id = doc["id"]

        # 1. 提出
        resp = client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["creator_token"]))
        assert resp.status_code == 200
        assert resp.json()["status"] == "reviewing"

        # 2. 検討承認
        resp = client.post(f"/api/documents/{doc_id}/review/approve", headers=auth_header(users["reviewer_token"]))
        assert resp.status_code == 200
        assert resp.json()["status"] == "pending_approval"

        # 3. 最終承認
        resp = client.post(f"/api/documents/{doc_id}/approve", headers=auth_header(users["approver_token"]))
        assert resp.status_code == 200
        assert resp.json()["status"] == "approved"

    def test_approval_history_is_recorded(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        doc_id = doc["id"]

        client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["creator_token"]))
        client.post(f"/api/documents/{doc_id}/review/approve", headers=auth_header(users["reviewer_token"]))
        client.post(f"/api/documents/{doc_id}/approve", headers=auth_header(users["approver_token"]))

        resp = client.get(f"/api/documents/{doc_id}", headers=auth_header(users["creator_token"]))
        history = resp.json()["approval_histories"]
        actions = [h["action"] for h in history]
        assert "submit" in actions
        assert "review_approve" in actions
        assert "final_approve" in actions


# ---------------------------------------------------------------------------
# 差し戻しフロー（US-R04, US-A03, US-C05）
# ---------------------------------------------------------------------------

class TestRejectionFlow:
    def test_reviewer_can_reject_with_comment(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        doc_id = doc["id"]

        client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["creator_token"]))
        resp = client.post(
            f"/api/documents/{doc_id}/review/reject",
            json={"comment": "金額が不明です"},
            headers=auth_header(users["reviewer_token"]),
        )
        assert resp.status_code == 200
        assert resp.json()["status"] == "rejected"

    def test_reject_without_comment_returns_422(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        doc_id = doc["id"]
        client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["creator_token"]))
        resp = client.post(
            f"/api/documents/{doc_id}/review/reject",
            json={"comment": ""},
            headers=auth_header(users["reviewer_token"]),
        )
        assert resp.status_code == 422

    def test_creator_can_resubmit_rejected_document(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        doc_id = doc["id"]

        client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["creator_token"]))
        client.post(
            f"/api/documents/{doc_id}/review/reject",
            json={"comment": "修正して"},
            headers=auth_header(users["reviewer_token"]),
        )
        # 修正して再提出
        client.put(f"/api/documents/{doc_id}", json={"title": "修正版"}, headers=auth_header(users["creator_token"]))
        resp = client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["creator_token"]))
        assert resp.status_code == 200
        assert resp.json()["status"] == "reviewing"


# ---------------------------------------------------------------------------
# 自己検討（creator = reviewer 兼任）（US-R05）
# ---------------------------------------------------------------------------

class TestSelfReview:
    def test_dual_role_user_gets_self_review_action(self, client, users):
        # dual は creator + reviewer 兼任
        doc = create_doc(client, users["dual_token"], users["dual_id"], users["approver_id"])
        doc_id = doc["id"]

        client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["dual_token"]))
        resp = client.post(f"/api/documents/{doc_id}/review/approve", headers=auth_header(users["dual_token"]))
        assert resp.status_code == 200

        # 履歴に self_review が記録されているか
        detail = client.get(f"/api/documents/{doc_id}", headers=auth_header(users["dual_token"]))
        actions = [h["action"] for h in detail.json()["approval_histories"]]
        assert "self_review" in actions


# ---------------------------------------------------------------------------
# 修正申請（US-F25）
# ---------------------------------------------------------------------------

class TestRevisionRequest:
    def test_creator_can_request_revision_on_approved_doc(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        doc_id = doc["id"]

        # 承認まで通す
        client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["creator_token"]))
        client.post(f"/api/documents/{doc_id}/review/approve", headers=auth_header(users["reviewer_token"]))
        client.post(f"/api/documents/{doc_id}/approve", headers=auth_header(users["approver_token"]))

        # 修正申請
        resp = client.post(
            f"/api/documents/{doc_id}/revise",
            json={"comment": "金額を修正します"},
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "draft"
        assert data["revision"] == 1

    def test_revise_without_comment_returns_422(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        doc_id = doc["id"]
        client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(users["creator_token"]))
        client.post(f"/api/documents/{doc_id}/review/approve", headers=auth_header(users["reviewer_token"]))
        client.post(f"/api/documents/{doc_id}/approve", headers=auth_header(users["approver_token"]))

        resp = client.post(
            f"/api/documents/{doc_id}/revise",
            json={"comment": ""},
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 422


# ---------------------------------------------------------------------------
# 通知（US-R01, US-A01）
# ---------------------------------------------------------------------------

class TestNotifications:
    def test_reviewer_receives_notification_on_submit(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        client.post(f"/api/documents/{doc['id']}/submit", headers=auth_header(users["creator_token"]))

        resp = client.get("/api/notifications", headers=auth_header(users["reviewer_token"]))
        assert resp.status_code == 200
        data = resp.json()
        assert data["unread_count"] >= 1
        assert any(doc["id"] == n["document_id"] for n in data["items"])

    def test_creator_receives_notification_on_rejection(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        client.post(f"/api/documents/{doc['id']}/submit", headers=auth_header(users["creator_token"]))
        client.post(
            f"/api/documents/{doc['id']}/review/reject",
            json={"comment": "修正して"},
            headers=auth_header(users["reviewer_token"]),
        )

        resp = client.get("/api/notifications", headers=auth_header(users["creator_token"]))
        assert resp.json()["unread_count"] >= 1

    def test_mark_notification_as_read(self, client, users):
        doc = create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        client.post(f"/api/documents/{doc['id']}/submit", headers=auth_header(users["creator_token"]))

        notifs = client.get("/api/notifications", headers=auth_header(users["reviewer_token"])).json()
        notif_id = notifs["items"][0]["id"]

        resp = client.put(f"/api/notifications/{notif_id}/read", headers=auth_header(users["reviewer_token"]))
        assert resp.status_code == 200

        updated = client.get("/api/notifications", headers=auth_header(users["reviewer_token"])).json()
        assert updated["unread_count"] == notifs["unread_count"] - 1
