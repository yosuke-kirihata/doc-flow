"""
ワークフローエンジンのユニットテスト（TDD: Red → Green → Refactor）

仕様書 spec.md のステータス遷移・制約を網羅する。
DBに依存しない純粋なロジックテスト。
"""
import pytest
from dataclasses import dataclass, field
from typing import Optional

from app.services.workflow import WorkflowEngine, WorkflowError


# ---------------------------------------------------------------------------
# テスト用のデータクラス（SQLAlchemy モデルの代替）
# ---------------------------------------------------------------------------

@dataclass
class FakeDocument:
    status: str
    created_by: str = "user-creator"
    reviewer_id: Optional[str] = "user-reviewer"
    approver_id: Optional[str] = "user-approver"
    revision: int = 0


@dataclass
class FakeUser:
    id: str
    roles: list = field(default_factory=list)

    def has_role(self, role: str) -> bool:
        return role in self.roles


# ---------------------------------------------------------------------------
# 1. submit: draft → reviewing
# ---------------------------------------------------------------------------

class TestSubmit:
    def test_creator_can_submit_draft(self):
        doc = FakeDocument(status="draft")
        user = FakeUser(id="user-creator", roles=["creator"])
        engine = WorkflowEngine()

        result = engine.submit(doc, user)

        assert result.new_status == "reviewing"
        assert result.action == "submit"

    def test_non_creator_cannot_submit(self):
        doc = FakeDocument(status="draft")
        user = FakeUser(id="user-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="creator"):
            engine.submit(doc, user)

    def test_cannot_submit_non_draft(self):
        doc = FakeDocument(status="reviewing")
        user = FakeUser(id="user-creator", roles=["creator"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError):
            engine.submit(doc, user)

    def test_creator_can_resubmit_rejected_document(self):
        """差し戻し後（rejected）の書類は修正して再提出できる（仕様 F17）"""
        doc = FakeDocument(status="rejected")
        user = FakeUser(id="user-creator", roles=["creator"])
        engine = WorkflowEngine()

        result = engine.submit(doc, user)

        assert result.new_status == "reviewing"
        assert result.action == "submit"

    def test_creator_must_be_document_owner(self):
        """提出できるのは書類の作成者本人のみ"""
        doc = FakeDocument(status="draft", created_by="user-creator")
        user = FakeUser(id="other-user", roles=["creator"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError):
            engine.submit(doc, user)


# ---------------------------------------------------------------------------
# 2. review_approve: reviewing → pending_approval
# ---------------------------------------------------------------------------

class TestReviewApprove:
    def test_reviewer_can_approve(self):
        doc = FakeDocument(status="reviewing")
        user = FakeUser(id="user-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        result = engine.review_approve(doc, user)

        assert result.new_status == "pending_approval"
        assert result.action == "review_approve"

    def test_self_review_recorded_when_creator_equals_reviewer(self):
        """兼任（creator = reviewer）時は self_review アクションとして記録"""
        doc = FakeDocument(status="reviewing", created_by="user-dual", reviewer_id="user-dual")
        user = FakeUser(id="user-dual", roles=["creator", "reviewer"])
        engine = WorkflowEngine()

        result = engine.review_approve(doc, user)

        assert result.new_status == "pending_approval"
        assert result.action == "self_review"

    def test_non_reviewer_cannot_review_approve(self):
        doc = FakeDocument(status="reviewing")
        user = FakeUser(id="user-approver", roles=["approver"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="reviewer"):
            engine.review_approve(doc, user)

    def test_cannot_review_approve_non_reviewing_status(self):
        doc = FakeDocument(status="draft")
        user = FakeUser(id="user-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="reviewing"):
            engine.review_approve(doc, user)

    def test_only_assigned_reviewer_can_approve(self):
        """担当検討者以外は承認不可"""
        doc = FakeDocument(status="reviewing", reviewer_id="user-reviewer")
        user = FakeUser(id="other-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError):
            engine.review_approve(doc, user)


# ---------------------------------------------------------------------------
# 3. review_reject: reviewing → rejected
# ---------------------------------------------------------------------------

class TestReviewReject:
    def test_reviewer_can_reject_with_comment(self):
        doc = FakeDocument(status="reviewing")
        user = FakeUser(id="user-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        result = engine.review_reject(doc, user, comment="修正が必要です")

        assert result.new_status == "rejected"
        assert result.action == "review_reject"
        assert result.comment == "修正が必要です"

    def test_reject_requires_comment(self):
        """差し戻しコメントは必須（仕様制約）"""
        doc = FakeDocument(status="reviewing")
        user = FakeUser(id="user-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="comment"):
            engine.review_reject(doc, user, comment="")

    def test_reject_requires_comment_not_none(self):
        doc = FakeDocument(status="reviewing")
        user = FakeUser(id="user-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="comment"):
            engine.review_reject(doc, user, comment=None)


# ---------------------------------------------------------------------------
# 4. final_approve: pending_approval → approved
# ---------------------------------------------------------------------------

class TestFinalApprove:
    def test_approver_can_final_approve(self):
        doc = FakeDocument(status="pending_approval")
        user = FakeUser(id="user-approver", roles=["approver"])
        engine = WorkflowEngine()

        result = engine.final_approve(doc, user)

        assert result.new_status == "approved"
        assert result.action == "final_approve"

    def test_non_approver_cannot_final_approve(self):
        doc = FakeDocument(status="pending_approval")
        user = FakeUser(id="user-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="approver"):
            engine.final_approve(doc, user)

    def test_cannot_final_approve_non_pending(self):
        doc = FakeDocument(status="reviewing")
        user = FakeUser(id="user-approver", roles=["approver"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="pending_approval"):
            engine.final_approve(doc, user)

    def test_only_assigned_approver_can_approve(self):
        doc = FakeDocument(status="pending_approval", approver_id="user-approver")
        user = FakeUser(id="other-approver", roles=["approver"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError):
            engine.final_approve(doc, user)


# ---------------------------------------------------------------------------
# 5. final_reject: pending_approval → rejected
# ---------------------------------------------------------------------------

class TestFinalReject:
    def test_approver_can_reject_with_comment(self):
        doc = FakeDocument(status="pending_approval")
        user = FakeUser(id="user-approver", roles=["approver"])
        engine = WorkflowEngine()

        result = engine.final_reject(doc, user, comment="内容に不備があります")

        assert result.new_status == "rejected"
        assert result.action == "final_reject"
        assert result.comment == "内容に不備があります"

    def test_final_reject_requires_comment(self):
        doc = FakeDocument(status="pending_approval")
        user = FakeUser(id="user-approver", roles=["approver"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="comment"):
            engine.final_reject(doc, user, comment="")


# ---------------------------------------------------------------------------
# 6. revise: approved → draft（修正申請）
# ---------------------------------------------------------------------------

class TestRevise:
    def test_creator_can_request_revision(self):
        doc = FakeDocument(status="approved", created_by="user-creator", revision=0)
        user = FakeUser(id="user-creator", roles=["creator"])
        engine = WorkflowEngine()

        result = engine.revise(doc, user, comment="金額を修正します")

        assert result.new_status == "draft"
        assert result.action == "revision_request"
        assert result.revision_increment == 1

    def test_revise_requires_comment(self):
        doc = FakeDocument(status="approved", created_by="user-creator")
        user = FakeUser(id="user-creator", roles=["creator"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="comment"):
            engine.revise(doc, user, comment="")

    def test_cannot_revise_non_approved(self):
        doc = FakeDocument(status="reviewing", created_by="user-creator")
        user = FakeUser(id="user-creator", roles=["creator"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="approved"):
            engine.revise(doc, user, comment="修正します")

    def test_non_creator_cannot_revise(self):
        doc = FakeDocument(status="approved", created_by="user-creator")
        user = FakeUser(id="user-reviewer", roles=["reviewer"])
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError):
            engine.revise(doc, user, comment="修正します")


# ---------------------------------------------------------------------------
# 7. approved ドキュメントは内容変更不可（仕様の絶対制約）
# ---------------------------------------------------------------------------

class TestApprovedImmutability:
    def test_approved_document_cannot_be_updated(self):
        """承認済み書類の内容変更は禁止（仕様制約）"""
        doc = FakeDocument(status="approved")
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError, match="approved"):
            engine.assert_editable(doc)

    def test_draft_document_can_be_edited(self):
        doc = FakeDocument(status="draft")
        engine = WorkflowEngine()
        engine.assert_editable(doc)  # should not raise

    def test_rejected_document_can_be_edited(self):
        doc = FakeDocument(status="rejected")
        engine = WorkflowEngine()
        engine.assert_editable(doc)  # should not raise

    def test_reviewing_document_cannot_be_edited(self):
        doc = FakeDocument(status="reviewing")
        engine = WorkflowEngine()

        with pytest.raises(WorkflowError):
            engine.assert_editable(doc)
