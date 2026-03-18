"""
通知サービスのユニットテスト（TDD）

DB に依存しない純粋なロジックテスト。
通知サービスは「誰に・どのメッセージを送るか」の決定ロジックをテストする。
"""
import pytest
from dataclasses import dataclass, field
from typing import Optional

from app.services.notification import NotificationService, NotificationSpec


# ---------------------------------------------------------------------------
# テスト用データクラス
# ---------------------------------------------------------------------------

@dataclass
class FakeDocument:
    id: str = "doc-001"
    title: str = "工数見積書 #1"
    doc_type: str = "estimate"
    created_by: str = "user-creator"
    reviewer_id: Optional[str] = "user-reviewer"
    approver_id: Optional[str] = "user-approver"


# ---------------------------------------------------------------------------
# 各ワークフローイベントで生成される通知仕様のテスト
# ---------------------------------------------------------------------------

class TestNotificationOnSubmit:
    def test_submit_notifies_reviewer(self):
        doc = FakeDocument()
        service = NotificationService()

        specs = service.on_submit(doc)

        assert len(specs) == 1
        assert specs[0].user_id == "user-reviewer"
        assert "工数見積書 #1" in specs[0].message
        assert specs[0].document_id == "doc-001"

    def test_submit_without_reviewer_raises(self):
        doc = FakeDocument(reviewer_id=None)
        service = NotificationService()

        with pytest.raises(ValueError, match="reviewer"):
            service.on_submit(doc)


class TestNotificationOnReviewApprove:
    def test_review_approve_notifies_approver(self):
        doc = FakeDocument()
        service = NotificationService()

        specs = service.on_review_approve(doc)

        assert len(specs) == 1
        assert specs[0].user_id == "user-approver"
        assert specs[0].document_id == "doc-001"

    def test_review_approve_without_approver_raises(self):
        doc = FakeDocument(approver_id=None)
        service = NotificationService()

        with pytest.raises(ValueError, match="approver"):
            service.on_review_approve(doc)


class TestNotificationOnReject:
    def test_review_reject_notifies_creator(self):
        doc = FakeDocument()
        service = NotificationService()

        specs = service.on_reject(doc, comment="修正してください")

        assert len(specs) == 1
        assert specs[0].user_id == "user-creator"
        assert "差し戻し" in specs[0].message
        assert "修正してください" in specs[0].message

    def test_final_reject_also_notifies_creator(self):
        doc = FakeDocument()
        service = NotificationService()

        specs = service.on_reject(doc, comment="内容に不備があります")

        assert specs[0].user_id == "user-creator"


class TestNotificationOnFinalApprove:
    def test_final_approve_notifies_creator(self):
        doc = FakeDocument()
        service = NotificationService()

        specs = service.on_final_approve(doc)

        assert len(specs) == 1
        assert specs[0].user_id == "user-creator"
        assert "承認" in specs[0].message


class TestNotificationOnRevise:
    def test_revise_notifies_reviewer(self):
        doc = FakeDocument()
        service = NotificationService()

        specs = service.on_revise(doc)

        assert len(specs) == 1
        assert specs[0].user_id == "user-reviewer"
        assert "修正申請" in specs[0].message
