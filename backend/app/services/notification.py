"""
通知サービス

ワークフローイベントごとに「誰に・何を通知するか」を決定する純粋なロジック層。
実際の DB への書き込みは API 層で行う（このモジュールは DB に依存しない）。
"""
from dataclasses import dataclass


@dataclass
class NotificationSpec:
    """通知の仕様（誰に・何を・どの書類について）"""
    user_id: str
    document_id: str
    message: str


class NotificationService:
    def on_submit(self, doc) -> list[NotificationSpec]:
        """提出時 → 検討者へ通知"""
        if not doc.reviewer_id:
            raise ValueError("reviewer が割り当てられていません")
        return [NotificationSpec(
            user_id=doc.reviewer_id,
            document_id=doc.id,
            message=f"「{doc.title}」が提出されました。検討をお願いします。",
        )]

    def on_review_approve(self, doc) -> list[NotificationSpec]:
        """検討承認時 → 承認者へ通知"""
        if not doc.approver_id:
            raise ValueError("approver が割り当てられていません")
        return [NotificationSpec(
            user_id=doc.approver_id,
            document_id=doc.id,
            message=f"「{doc.title}」の検討が完了しました。最終承認をお願いします。",
        )]

    def on_reject(self, doc, comment: str) -> list[NotificationSpec]:
        """差し戻し時（検討・最終どちらも）→ 作成者へ通知"""
        return [NotificationSpec(
            user_id=doc.created_by,
            document_id=doc.id,
            message=f"「{doc.title}」に差し戻しがありました。コメント: {comment}",
        )]

    def on_final_approve(self, doc) -> list[NotificationSpec]:
        """最終承認時 → 作成者へ通知"""
        return [NotificationSpec(
            user_id=doc.created_by,
            document_id=doc.id,
            message=f"「{doc.title}」が承認されました。",
        )]

    def on_revise(self, doc) -> list[NotificationSpec]:
        """修正申請時 → 検討者へ通知（再度フローが始まるため）"""
        if not doc.reviewer_id:
            return []
        return [NotificationSpec(
            user_id=doc.reviewer_id,
            document_id=doc.id,
            message=f"「{doc.title}」の修正申請が行われました。再度検討をお願いします。",
        )]
