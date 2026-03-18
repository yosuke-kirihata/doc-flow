"""
ワークフローエンジン

仕様書の絶対制約：
- 承認済み（approved）書類の内容変更は禁止
- 差し戻しは常に rejected → draft へ戻す
- 差し戻しコメントは必須
- 兼任時（creator = reviewer）でも self_review として記録
- フロー制御はすべてサーバーサイドで行う
"""
from dataclasses import dataclass
from typing import Optional


class WorkflowError(Exception):
    pass


@dataclass
class TransitionResult:
    new_status: str
    action: str
    comment: Optional[str] = None
    revision_increment: int = 0


class WorkflowEngine:
    # 編集可能なステータス（draft / rejected のみ）
    EDITABLE_STATUSES = {"draft", "rejected"}

    def assert_editable(self, doc) -> None:
        """書類が編集可能な状態かを検証する（承認済みは変更禁止）"""
        if doc.status not in self.EDITABLE_STATUSES:
            raise WorkflowError(
                f"ステータス '{doc.status}' の書類は編集できません。"
                f"編集可能なステータス: {self.EDITABLE_STATUSES}"
                + (" (approved documents are immutable)" if doc.status == "approved" else "")
            )

    def submit(self, doc, user) -> TransitionResult:
        """提出: draft → reviewing（作成者本人のみ）"""
        if not user.has_role("creator"):
            raise WorkflowError("提出は creator ロールが必要です")
        if str(doc.created_by) != str(user.id):
            raise WorkflowError("書類の作成者本人のみ提出できます")
        if doc.status not in ("draft", "rejected"):
            raise WorkflowError(
                f"提出は draft または rejected ステータスの書類のみ可能です（現在: {doc.status}）"
            )
        return TransitionResult(new_status="reviewing", action="submit")

    def review_approve(self, doc, user) -> TransitionResult:
        """検討承認: reviewing → pending_approval（担当検討者のみ）"""
        if not user.has_role("reviewer"):
            raise WorkflowError("検討承認は reviewer ロールが必要です")
        if str(doc.reviewer_id) != str(user.id):
            raise WorkflowError("担当検討者のみ検討承認できます")
        if doc.status != "reviewing":
            raise WorkflowError(
                f"検討承認は reviewing ステータスの書類のみ可能です（現在: {doc.status}）"
            )

        # 兼任（creator = reviewer）時は self_review として記録
        is_self_review = str(doc.created_by) == str(user.id)
        action = "self_review" if is_self_review else "review_approve"

        return TransitionResult(new_status="pending_approval", action=action)

    def review_reject(self, doc, user, comment: Optional[str]) -> TransitionResult:
        """検討差し戻し: reviewing → rejected（コメント必須）"""
        if not user.has_role("reviewer"):
            raise WorkflowError("差し戻しは reviewer ロールが必要です")
        if str(doc.reviewer_id) != str(user.id):
            raise WorkflowError("担当検討者のみ差し戻しできます")
        if doc.status != "reviewing":
            raise WorkflowError(
                f"差し戻しは reviewing ステータスの書類のみ可能です（現在: {doc.status}）"
            )
        if not comment:
            raise WorkflowError("差し戻しには comment が必須です")

        return TransitionResult(new_status="rejected", action="review_reject", comment=comment)

    def final_approve(self, doc, user) -> TransitionResult:
        """最終承認: pending_approval → approved（担当承認者のみ）"""
        if not user.has_role("approver"):
            raise WorkflowError("最終承認は approver ロールが必要です")
        if str(doc.approver_id) != str(user.id):
            raise WorkflowError("担当承認者のみ最終承認できます")
        if doc.status != "pending_approval":
            raise WorkflowError(
                f"最終承認は pending_approval ステータスの書類のみ可能です（現在: {doc.status}）"
            )
        return TransitionResult(new_status="approved", action="final_approve")

    def final_reject(self, doc, user, comment: Optional[str]) -> TransitionResult:
        """最終差し戻し: pending_approval → rejected（コメント必須）"""
        if not user.has_role("approver"):
            raise WorkflowError("差し戻しは approver ロールが必要です")
        if str(doc.approver_id) != str(user.id):
            raise WorkflowError("担当承認者のみ差し戻しできます")
        if doc.status != "pending_approval":
            raise WorkflowError(
                f"差し戻しは pending_approval ステータスの書類のみ可能です（現在: {doc.status}）"
            )
        if not comment:
            raise WorkflowError("差し戻しには comment が必須です")

        return TransitionResult(new_status="rejected", action="final_reject", comment=comment)

    def revise(self, doc, user, comment: Optional[str]) -> TransitionResult:
        """修正申請: approved → draft（作成者本人のみ、コメント必須）"""
        if not user.has_role("creator"):
            raise WorkflowError("修正申請は creator ロールが必要です")
        if str(doc.created_by) != str(user.id):
            raise WorkflowError("書類の作成者本人のみ修正申請できます")
        if doc.status != "approved":
            raise WorkflowError(
                f"修正申請は approved ステータスの書類のみ可能です（現在: {doc.status}）"
            )
        if not comment:
            raise WorkflowError("修正申請には comment が必須です")

        return TransitionResult(
            new_status="draft",
            action="revision_request",
            comment=comment,
            revision_increment=1,
        )
