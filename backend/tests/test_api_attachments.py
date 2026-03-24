"""
添付ファイル API の統合テスト

アップロード・一覧・ダウンロード・削除、およびバリデーション・権限・ワークフロー連携。
"""
import io
import pytest
from unittest.mock import patch

from tests.conftest import create_user, login, auth_header


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def users(client):
    """テスト用ユーザーセット"""
    creator_id = create_user(client, "Creator", "creator@example.com", "pass", ["creator"])
    reviewer_id = create_user(client, "Reviewer", "reviewer@example.com", "pass", ["reviewer"])
    approver_id = create_user(client, "Approver", "approver@example.com", "pass", ["approver"])
    other_id = create_user(client, "Other", "other@example.com", "pass", ["creator"])
    return {
        "creator_id": creator_id,
        "reviewer_id": reviewer_id,
        "approver_id": approver_id,
        "other_id": other_id,
        "creator_token": login(client, "creator@example.com", "pass"),
        "reviewer_token": login(client, "reviewer@example.com", "pass"),
        "approver_token": login(client, "approver@example.com", "pass"),
        "other_token": login(client, "other@example.com", "pass"),
    }


def _create_doc(client, token, reviewer_id=None, approver_id=None):
    """ドキュメント作成ヘルパー"""
    payload = {"title": "テスト書類", "description": "添付ファイルテスト用"}
    if reviewer_id:
        payload["reviewer_id"] = reviewer_id
    if approver_id:
        payload["approver_id"] = approver_id
    resp = client.post("/api/documents", json=payload, headers=auth_header(token))
    assert resp.status_code == 201, resp.json()
    return resp.json()


def _make_pdf(size: int = 1024) -> tuple:
    """テスト用 PDF バイナリを生成"""
    content = b"%PDF-1.4 " + b"x" * (size - 9)
    return ("test.pdf", io.BytesIO(content), "application/pdf")


def _make_png(size: int = 512) -> tuple:
    """テスト用 PNG バイナリを生成"""
    content = b"\x89PNG" + b"x" * (size - 4)
    return ("image.png", io.BytesIO(content), "image/png")


def _upload(client, doc_id, token, file_tuple=None):
    """添付ファイルアップロードヘルパー"""
    if file_tuple is None:
        file_tuple = _make_pdf()
    return client.post(
        f"/api/documents/{doc_id}/attachments",
        files={"file": file_tuple},
        headers=auth_header(token),
    )


def _submit(client, doc_id, token):
    return client.post(f"/api/documents/{doc_id}/submit", headers=auth_header(token))


def _review_approve(client, doc_id, token):
    return client.post(f"/api/documents/{doc_id}/review/approve", headers=auth_header(token))


def _review_reject(client, doc_id, token, comment="修正してください"):
    return client.post(
        f"/api/documents/{doc_id}/review/reject",
        json={"comment": comment},
        headers=auth_header(token),
    )


def _final_approve(client, doc_id, token):
    return client.post(f"/api/documents/{doc_id}/approve", headers=auth_header(token))


# ---------------------------------------------------------------------------
# Happy Path
# ---------------------------------------------------------------------------

class TestUploadAttachment:
    def test_upload_to_draft_document(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        resp = _upload(client, doc["id"], users["creator_token"])

        assert resp.status_code == 201
        data = resp.json()
        assert data["file_name"] == "test.pdf"
        assert data["mime_type"] == "application/pdf"
        assert data["file_size"] > 0
        assert "id" in data
        assert "uploaded_by" in data
        assert "created_at" in data

    def test_upload_to_rejected_document(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        _submit(client, doc["id"], users["creator_token"])
        _review_reject(client, doc["id"], users["reviewer_token"])

        resp = _upload(client, doc["id"], users["creator_token"])
        assert resp.status_code == 201

    def test_upload_multiple_files(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])

        resp1 = _upload(client, doc["id"], users["creator_token"], _make_pdf())
        resp2 = _upload(client, doc["id"], users["creator_token"], _make_png())

        assert resp1.status_code == 201
        assert resp2.status_code == 201

        list_resp = client.get(
            f"/api/documents/{doc['id']}/attachments",
            headers=auth_header(users["creator_token"]),
        )
        assert len(list_resp.json()) == 2


class TestListAttachments:
    def test_list_attachments_empty(self, client, users):
        doc = _create_doc(client, users["creator_token"])
        resp = client.get(
            f"/api/documents/{doc['id']}/attachments",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 200
        assert resp.json() == []

    def test_list_attachments_returns_uploaded_files(self, client, users):
        doc = _create_doc(client, users["creator_token"])
        _upload(client, doc["id"], users["creator_token"], _make_pdf())
        _upload(client, doc["id"], users["creator_token"], _make_png())

        resp = client.get(
            f"/api/documents/{doc['id']}/attachments",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 2
        names = {a["file_name"] for a in data}
        assert "test.pdf" in names
        assert "image.png" in names


class TestDownloadAttachment:
    def test_download_returns_file_content(self, client, users):
        doc = _create_doc(client, users["creator_token"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        resp = client.get(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 200
        assert len(resp.content) > 0


class TestDeleteAttachment:
    def test_creator_can_delete_from_draft(self, client, users):
        doc = _create_doc(client, users["creator_token"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        resp = client.delete(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 204

        # 削除後は一覧に表示されない
        list_resp = client.get(
            f"/api/documents/{doc['id']}/attachments",
            headers=auth_header(users["creator_token"]),
        )
        assert len(list_resp.json()) == 0

    def test_creator_can_delete_from_rejected(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        _upload(client, doc["id"], users["creator_token"])
        _submit(client, doc["id"], users["creator_token"])
        _review_reject(client, doc["id"], users["reviewer_token"])

        # rejected 状態で添付を再アップロード＆削除
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        resp = client.delete(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 204


# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------

class TestAttachmentValidation:
    def test_upload_exceeding_max_file_size(self, client, users):
        doc = _create_doc(client, users["creator_token"])
        # 10MB + 1 byte
        big_content = b"%PDF-1.4 " + b"x" * (10 * 1024 * 1024)
        resp = _upload(
            client, doc["id"], users["creator_token"],
            ("big.pdf", io.BytesIO(big_content), "application/pdf"),
        )
        assert resp.status_code == 400
        assert "上限" in resp.json()["detail"] or "サイズ" in resp.json()["detail"]

    def test_upload_disallowed_mime_type(self, client, users):
        doc = _create_doc(client, users["creator_token"])
        resp = _upload(
            client, doc["id"], users["creator_token"],
            ("script.sh", io.BytesIO(b"#!/bin/bash\necho hi"), "application/x-sh"),
        )
        assert resp.status_code == 400
        assert "許可されていない" in resp.json()["detail"]

    def test_upload_exceeding_total_file_size(self, client, users):
        doc = _create_doc(client, users["creator_token"])
        # 9MB × 3 = 27MB、4つ目で 36MB > 30MB 制限
        chunk = b"%PDF-1.4 " + b"x" * (9 * 1024 * 1024)
        for i in range(3):
            resp = _upload(
                client, doc["id"], users["creator_token"],
                (f"file{i}.pdf", io.BytesIO(chunk), "application/pdf"),
            )
            assert resp.status_code == 201, f"Upload {i} failed: {resp.json()}"

        # 4つ目で合計超過
        resp = _upload(
            client, doc["id"], users["creator_token"],
            ("file3.pdf", io.BytesIO(chunk), "application/pdf"),
        )
        assert resp.status_code == 400
        assert "上限" in resp.json()["detail"]


# ---------------------------------------------------------------------------
# Permission / State
# ---------------------------------------------------------------------------

class TestAttachmentStatusRestrictions:
    def test_cannot_upload_to_reviewing_document(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        _submit(client, doc["id"], users["creator_token"])

        resp = _upload(client, doc["id"], users["creator_token"])
        assert resp.status_code == 403

    def test_cannot_upload_to_pending_approval_document(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        _submit(client, doc["id"], users["creator_token"])
        _review_approve(client, doc["id"], users["reviewer_token"])

        resp = _upload(client, doc["id"], users["creator_token"])
        assert resp.status_code == 403

    def test_cannot_upload_to_approved_document(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        _submit(client, doc["id"], users["creator_token"])
        _review_approve(client, doc["id"], users["reviewer_token"])
        _final_approve(client, doc["id"], users["approver_token"])

        resp = _upload(client, doc["id"], users["creator_token"])
        assert resp.status_code == 403

    def test_cannot_delete_from_reviewing_document(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        _submit(client, doc["id"], users["creator_token"])

        resp = client.delete(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 403

    def test_cannot_delete_from_approved_document(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        _submit(client, doc["id"], users["creator_token"])
        _review_approve(client, doc["id"], users["reviewer_token"])
        _final_approve(client, doc["id"], users["approver_token"])

        resp = client.delete(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 403


class TestAttachmentPermissions:
    def test_non_creator_cannot_delete_attachment(self, client, users):
        doc = _create_doc(client, users["creator_token"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        resp = client.delete(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["other_token"]),
        )
        assert resp.status_code == 403

    def test_any_authenticated_user_can_download(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        # reviewer がダウンロードできる
        resp = client.get(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["reviewer_token"]),
        )
        assert resp.status_code == 200

    def test_download_accessible_after_approval(self, client, users):
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        _submit(client, doc["id"], users["creator_token"])
        _review_approve(client, doc["id"], users["reviewer_token"])
        _final_approve(client, doc["id"], users["approver_token"])

        # approved 後もダウンロード可能
        resp = client.get(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["approver_token"]),
        )
        assert resp.status_code == 200


class TestAttachment404:
    def test_upload_to_nonexistent_document(self, client, users):
        import uuid
        fake_id = str(uuid.uuid4())
        resp = _upload(client, fake_id, users["creator_token"])
        assert resp.status_code == 404

    def test_download_nonexistent_attachment(self, client, users):
        import uuid
        doc = _create_doc(client, users["creator_token"])
        fake_att_id = str(uuid.uuid4())
        resp = client.get(
            f"/api/documents/{doc['id']}/attachments/{fake_att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 404

    def test_delete_nonexistent_attachment(self, client, users):
        import uuid
        doc = _create_doc(client, users["creator_token"])
        fake_att_id = str(uuid.uuid4())
        resp = client.delete(
            f"/api/documents/{doc['id']}/attachments/{fake_att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 404

    def test_list_attachments_nonexistent_document(self, client, users):
        import uuid
        fake_id = str(uuid.uuid4())
        resp = client.get(
            f"/api/documents/{fake_id}/attachments",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 404

    def test_download_from_nonexistent_document(self, client, users):
        import uuid
        fake_doc_id = str(uuid.uuid4())
        fake_att_id = str(uuid.uuid4())
        resp = client.get(
            f"/api/documents/{fake_doc_id}/attachments/{fake_att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 404


# ---------------------------------------------------------------------------
# Integration / Workflow
# ---------------------------------------------------------------------------

class TestAttachmentWorkflow:
    def test_attachment_survives_submit(self, client, users):
        """作成 → アップロード → 提出 → 添付ファイルがまだ取得可能"""
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        _submit(client, doc["id"], users["creator_token"])

        # reviewing 状態でも一覧取得可能
        list_resp = client.get(
            f"/api/documents/{doc['id']}/attachments",
            headers=auth_header(users["reviewer_token"]),
        )
        assert list_resp.status_code == 200
        assert len(list_resp.json()) == 1
        assert list_resp.json()[0]["id"] == att_id

    def test_full_workflow_attachments_readable(self, client, users):
        """作成 → アップロード → 提出 → 検討承認 → 最終承認 → 添付ファイル取得可能"""
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        upload_resp = _upload(client, doc["id"], users["creator_token"])
        att_id = upload_resp.json()["id"]

        _submit(client, doc["id"], users["creator_token"])
        _review_approve(client, doc["id"], users["reviewer_token"])
        _final_approve(client, doc["id"], users["approver_token"])

        # 承認後も一覧・ダウンロード可能
        list_resp = client.get(
            f"/api/documents/{doc['id']}/attachments",
            headers=auth_header(users["creator_token"]),
        )
        assert list_resp.status_code == 200
        assert len(list_resp.json()) == 1

        dl_resp = client.get(
            f"/api/documents/{doc['id']}/attachments/{att_id}",
            headers=auth_header(users["creator_token"]),
        )
        assert dl_resp.status_code == 200
        assert len(dl_resp.content) > 0

    def test_document_response_includes_attachments(self, client, users):
        """書類レスポンスに attachments 配列が含まれる"""
        doc = _create_doc(client, users["creator_token"])

        # 添付なし → 空配列
        resp = client.get(
            f"/api/documents/{doc['id']}",
            headers=auth_header(users["creator_token"]),
        )
        assert resp.status_code == 200
        assert resp.json()["attachments"] == []

        # 添付ありの場合
        _upload(client, doc["id"], users["creator_token"])
        resp = client.get(
            f"/api/documents/{doc['id']}",
            headers=auth_header(users["creator_token"]),
        )
        assert len(resp.json()["attachments"]) == 1

    def test_reject_then_reattach_and_resubmit(self, client, users):
        """差し戻し後に再添付して再提出"""
        doc = _create_doc(client, users["creator_token"], users["reviewer_id"], users["approver_id"])
        _upload(client, doc["id"], users["creator_token"])
        _submit(client, doc["id"], users["creator_token"])
        _review_reject(client, doc["id"], users["reviewer_token"])

        # rejected → 新しいファイルをアップロード
        resp = _upload(client, doc["id"], users["creator_token"], _make_png())
        assert resp.status_code == 201

        # 再提出
        resp = _submit(client, doc["id"], users["creator_token"])
        assert resp.status_code == 200
        assert resp.json()["status"] == "reviewing"

        # 添付ファイルは2つ
        list_resp = client.get(
            f"/api/documents/{doc['id']}/attachments",
            headers=auth_header(users["reviewer_token"]),
        )
        assert len(list_resp.json()) == 2
