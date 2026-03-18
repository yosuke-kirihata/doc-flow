# CLAUDE.md

## プロジェクト

**DocFlow** — 汎用ドキュメント承認ワークフローシステム（学習用OSS）  
詳細仕様：`docs/spec.md`

---

## 技術スタック

| レイヤー | 技術 |
|---|---|
| フロントエンド | React + TypeScript |
| バックエンド | 未定（Node.js / Python / Go） |
| DB | PostgreSQL（JSONB活用） |
| PDF生成 | openpyxl + LibreOffice headless |
| 認証 | JWT |
| インフラ | Docker / Docker Compose（Linux） |

---

## 設計上の絶対制約

- 承認済み書類（`approved`）の内容変更は禁止。DBレベルで制御する
- 差し戻しは常に `draft` へ戻す。中間ステップへの差し戻しは存在しない
- 差し戻しコメントは必須入力
- 兼任時（creator = reviewer）でも検討ステップの記録を必ず残す（`self_review`として記録）
- フロー制御はすべてサーバーサイドで行う。フロントはボタン表示の出し分けのみ

## ステータス

`draft` → `reviewing` → `pending_approval` → `approved`  
差し戻し時：任意のステップ → `rejected` → `draft`（再作成）

## ロール

`creator`（作成）/ `reviewer`（検討）/ `approver`（最終承認）  
1ユーザーが複数ロールを兼務可能

---

## 未決定事項（実装前に確認）

- **U01**：承認後の修正可否（変更不可 / 再承認フロー / 改訂版作成）
- **U03**：xlsxテンプレートの項目・セルサイズ → 文字数上限値の決定に必要
- **U04**：顧客マスタの要否（作業報告書のメール送付機能に影響）