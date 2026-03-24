# DocFlow

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

汎用ドキュメント承認ワークフローシステム

紙や Excel による書類回覧・押印フローを電子化します。  
書類の種別を問わず、任意のファイルを添付して承認フローに載せられる汎用設計です。

## 技術スタック

| レイヤー | 技術 |
|---|---|
| フロントエンド | React 19 + TypeScript, Vite, Tailwind CSS |
| バックエンド | Python 3.12+, FastAPI, SQLAlchemy |
| DB | SQLite |
| 認証 | JWT（python-jose + bcrypt） |
| テスト | pytest（バックエンド）, Vitest + Playwright（フロントエンド） |

## セットアップ

### 前提条件

- Python 3.12+
- Node.js 22+
- [uv](https://docs.astral.sh/uv/)（Python パッケージマネージャ）

### バックエンド

```bash
cd backend
cp ../.env.example .env   # 必要に応じて SECRET_KEY を変更
uv sync                   # 依存インストール
uv run uvicorn app.main:app --reload --port 8000
```

API: http://localhost:8000/docs （Swagger UI）

### フロントエンド

```bash
cd frontend
npm install
npm run dev
```

UI: http://localhost:5173

> フロントエンドの `/api` リクエストは Vite プロキシ経由で `localhost:8000` に転送されます。

## テスト

```bash
# バックエンド
cd backend
uv run pytest -v

# フロントエンド（単体テスト）
cd frontend
npm test

# フロントエンド（E2E）
npm run test:e2e
```

## 承認フロー

```
draft → reviewing → pending_approval → approved
  ↑                       ↓
  └──── rejected ←────────┘
```

| ロール | 権限 |
|---|---|
| `creator` | 書類作成・ファイル添付・提出・修正申請 |
| `reviewer` | 検討承認 / 差し戻し |
| `approver` | 最終承認 / 差し戻し・ユーザー管理 |

1 ユーザーが複数ロールを兼務可能。差し戻し時はコメント必須。

## ライセンス

MIT
