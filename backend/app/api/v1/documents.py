import uuid as _uuid_mod
from datetime import datetime, timezone
from typing import Optional


def _now() -> datetime:
    """ナイーブ UTC datetime を返す（モデルの Column(DateTime) に合わせる）"""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _to_uuid(value: str) -> _uuid_mod.UUID:
    try:
        return _uuid_mod.UUID(str(value))
    except (ValueError, AttributeError):
        raise HTTPException(status_code=400, detail="不正な ID 形式です")

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.approval import ApprovalHistory
from app.models.document import Document
from app.models.notification import Notification
from app.models.user import User
from app.schemas.document import (
    DocumentCreate, DocumentResponse, DocumentUpdate,
    ApprovalHistoryResponse, RejectRequest, ReviseRequest,
)
from app.services.notification import NotificationService
from app.services.workflow import WorkflowEngine, WorkflowError

router = APIRouter(prefix="/documents", tags=["documents"])

_workflow = WorkflowEngine()
_notif_service = NotificationService()


def _to_response(doc: Document, db: Session) -> DocumentResponse:
    # 承認履歴のactor_idを一括取得してN+1を防ぐ
    actor_ids = list({h.actor_id for h in doc.approval_histories})
    related_ids = [id for id in [doc.created_by, doc.reviewer_id, doc.approver_id] if id is not None]
    all_ids = list(set(actor_ids + related_ids))
    users_map = {u.id: u for u in db.query(User).filter(User.id.in_(all_ids)).all()} if all_ids else {}

    histories = []
    for h in doc.approval_histories:
        actor = users_map.get(h.actor_id)
        histories.append(ApprovalHistoryResponse(
            id=h.id,
            actor_id=h.actor_id,
            actor_name=actor.name if actor else "unknown",
            action=h.action,
            comment=h.comment,
            acted_at=h.acted_at,
        ))

    creator = users_map.get(doc.created_by)
    reviewer = users_map.get(doc.reviewer_id) if doc.reviewer_id else None
    approver = users_map.get(doc.approver_id) if doc.approver_id else None

    return DocumentResponse(
        id=doc.id,
        doc_type=doc.doc_type,
        title=doc.title,
        status=doc.status,
        created_by=doc.created_by,
        reviewer_id=doc.reviewer_id,
        approver_id=doc.approver_id,
        form_data=doc.form_data,
        pdf_path=doc.pdf_path,
        revision=doc.revision,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
        approval_histories=histories,
        creator_name=creator.name if creator else None,
        reviewer_name=reviewer.name if reviewer else None,
        approver_name=approver.name if approver else None,
    )


def _save_notifications(db: Session, specs):
    for spec in specs:
        db.add(Notification(
            id=_uuid_mod.uuid4(),
            user_id=spec.user_id,
            document_id=spec.document_id,
            message=spec.message,
        ))


def _add_history(db: Session, doc: Document, actor: User, action: str, comment: Optional[str] = None):
    db.add(ApprovalHistory(
        id=_uuid_mod.uuid4(),
        document_id=doc.id,
        actor_id=actor.id,
        action=action,
        comment=comment,
        acted_at=_now(),
    ))


def _get_doc_or_404(doc_id: str, db: Session) -> Document:
    doc = db.query(Document).filter(Document.id == _to_uuid(doc_id)).first()
    if not doc:
        raise HTTPException(status_code=404, detail="書類が見つかりません")
    return doc


def _make_fake_user(user: User):
    """workflow エンジン用のダックタイピングオブジェクト"""
    roles = {r.role for r in user.roles}

    class _FU:
        id = str(user.id)

        def has_role(self, role: str) -> bool:
            return role in roles

    return _FU()


# ---------------------------------------------------------------------------
# CRUD
# ---------------------------------------------------------------------------

@router.get("", response_model=list[DocumentResponse])
def list_documents(
    status_filter: Optional[str] = Query(None, alias="status"),
    doc_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Document)
    if status_filter:
        q = q.filter(Document.status == status_filter)
    if doc_type:
        q = q.filter(Document.doc_type == doc_type)
    docs = q.order_by(Document.updated_at.desc()).all()
    return [_to_response(d, db) for d in docs]


@router.post("", response_model=DocumentResponse, status_code=201)
def create_document(
    body: DocumentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not any(r.role == "creator" for r in current_user.roles):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="creator ロールが必要です")
    doc = Document(
        id=_uuid_mod.uuid4(),
        doc_type=body.doc_type,
        title=body.title,
        form_data=body.form_data,
        status="draft",
        created_by=current_user.id,
        reviewer_id=body.reviewer_id,
        approver_id=body.approver_id,
        revision=0,
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return _to_response(doc, db)


@router.get("/{doc_id}", response_model=DocumentResponse)
def get_document(
    doc_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _to_response(_get_doc_or_404(doc_id, db), db)


@router.put("/{doc_id}", response_model=DocumentResponse)
def update_document(
    doc_id: str,
    body: DocumentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = _get_doc_or_404(doc_id, db)
    try:
        _workflow.assert_editable(doc)
    except WorkflowError as e:
        raise HTTPException(status_code=403, detail=str(e))
    if str(doc.created_by) != str(current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="書類の作成者のみ編集できます")

    if body.title is not None:
        doc.title = body.title
    if body.form_data is not None:
        doc.form_data = body.form_data
    if body.reviewer_id is not None:
        doc.reviewer_id = body.reviewer_id
    if body.approver_id is not None:
        doc.approver_id = body.approver_id
    doc.updated_at = _now()
    db.commit()
    db.refresh(doc)
    return _to_response(doc, db)


# ---------------------------------------------------------------------------
# 承認フロー
# ---------------------------------------------------------------------------

@router.post("/{doc_id}/submit", response_model=DocumentResponse)
def submit(
    doc_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = _get_doc_or_404(doc_id, db)
    try:
        result = _workflow.submit(doc, _make_fake_user(current_user))
    except WorkflowError as e:
        raise HTTPException(status_code=403, detail=str(e))

    doc.status = result.new_status
    doc.updated_at = _now()
    _add_history(db, doc, current_user, result.action)
    _save_notifications(db, _notif_service.on_submit(doc))
    db.commit()
    db.refresh(doc)
    return _to_response(doc, db)


@router.post("/{doc_id}/review/approve", response_model=DocumentResponse)
def review_approve(
    doc_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = _get_doc_or_404(doc_id, db)
    try:
        result = _workflow.review_approve(doc, _make_fake_user(current_user))
    except WorkflowError as e:
        raise HTTPException(status_code=403, detail=str(e))

    doc.status = result.new_status
    doc.updated_at = _now()
    _add_history(db, doc, current_user, result.action)
    _save_notifications(db, _notif_service.on_review_approve(doc))
    db.commit()
    db.refresh(doc)
    return _to_response(doc, db)


@router.post("/{doc_id}/review/reject", response_model=DocumentResponse)
def review_reject(
    doc_id: str,
    body: RejectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = _get_doc_or_404(doc_id, db)
    try:
        result = _workflow.review_reject(doc, _make_fake_user(current_user), comment=body.comment)
    except WorkflowError as e:
        raise HTTPException(status_code=403, detail=str(e))

    doc.status = result.new_status
    doc.updated_at = _now()
    _add_history(db, doc, current_user, result.action, comment=result.comment)
    _save_notifications(db, _notif_service.on_reject(doc, comment=result.comment))
    db.commit()
    db.refresh(doc)
    return _to_response(doc, db)


@router.post("/{doc_id}/approve", response_model=DocumentResponse)
def final_approve(
    doc_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = _get_doc_or_404(doc_id, db)
    try:
        result = _workflow.final_approve(doc, _make_fake_user(current_user))
    except WorkflowError as e:
        raise HTTPException(status_code=403, detail=str(e))

    doc.status = result.new_status
    doc.updated_at = _now()
    _add_history(db, doc, current_user, result.action)
    _save_notifications(db, _notif_service.on_final_approve(doc))
    db.commit()
    db.refresh(doc)
    return _to_response(doc, db)


@router.post("/{doc_id}/reject", response_model=DocumentResponse)
def final_reject(
    doc_id: str,
    body: RejectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = _get_doc_or_404(doc_id, db)
    try:
        result = _workflow.final_reject(doc, _make_fake_user(current_user), comment=body.comment)
    except WorkflowError as e:
        raise HTTPException(status_code=403, detail=str(e))

    doc.status = result.new_status
    doc.updated_at = _now()
    _add_history(db, doc, current_user, result.action, comment=result.comment)
    _save_notifications(db, _notif_service.on_reject(doc, comment=result.comment))
    db.commit()
    db.refresh(doc)
    return _to_response(doc, db)


@router.post("/{doc_id}/revise", response_model=DocumentResponse)
def revise(
    doc_id: str,
    body: ReviseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = _get_doc_or_404(doc_id, db)
    try:
        result = _workflow.revise(doc, _make_fake_user(current_user), comment=body.comment)
    except WorkflowError as e:
        raise HTTPException(status_code=403, detail=str(e))

    doc.status = result.new_status
    doc.revision += result.revision_increment
    doc.updated_at = _now()
    _add_history(db, doc, current_user, result.action, comment=result.comment)
    _save_notifications(db, _notif_service.on_revise(doc))
    db.commit()
    db.refresh(doc)
    return _to_response(doc, db)
