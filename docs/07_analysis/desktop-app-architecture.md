# デスクトップアプリ化システム構成設計

**作成日**: 2025年1月7日  
**バージョン**: 1.0  
**対象**: transfer-grade-sheet デスクトップアプリ化

---

## 目次

1. [システム全体構成](#1-システム全体構成)
2. [技術スタック](#2-技術スタック)
3. [アーキテクチャ詳細](#3-アーキテクチャ詳細)
4. [データフロー](#4-データフロー)
5. [実装方針](#5-実装方針)

---

## 1. システム全体構成

### 1.1 デスクトップアプリケーション構成

```
┌─────────────────────────────────────────────────────────────┐
│                    デスクトップアプリケーション                │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │   UI Layer      │  │  Business Logic │  │  Data Layer     │ │
│  │   (Electron)    │  │   (Node.js)     │  │   (SQLite)      │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │  File System    │  │  Local Storage  │  │  AI Integration │ │
│  │  (Native APIs)  │  │   (SQLite)      │  │   (Gemini API)  │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 現在のWebアプリとの比較

| 項目 | Webアプリ | デスクトップアプリ |
|------|-----------|-------------------|
| **フロントエンド** | Next.js (React) | Electron + React |
| **バックエンド** | Next.js API Routes | Node.js + Express |
| **データベース** | Supabase (PostgreSQL) | SQLite (ローカル) |
| **認証** | Supabase Auth | ローカル認証 |
| **ファイル保存** | Supabase Storage | ローカルファイルシステム |
| **AI連携** | Gemini API | Gemini API (外部) |
| **デプロイ** | Vercel | インストーラー |

---

## 2. 技術スタック

### 2.1 フロントエンド

```json
{
  "framework": "Electron",
  "ui": "React 18 + TypeScript",
  "styling": "Tailwind CSS + Shadcn/ui",
  "state": "Zustand または Redux Toolkit",
  "routing": "React Router",
  "forms": "React Hook Form + Zod"
}
```

### 2.2 バックエンド

```json
{
  "runtime": "Node.js 18+",
  "framework": "Express.js",
  "database": "SQLite3 + Prisma ORM",
  "authentication": "JWT + bcrypt",
  "file_processing": "Sharp, PDF-lib",
  "ai_integration": "Google Gemini API"
}
```

### 2.3 開発・ビルド

```json
{
  "build_tool": "Vite + Electron Builder",
  "package_manager": "npm/yarn",
  "testing": "Jest + Playwright",
  "linting": "ESLint + Prettier",
  "type_checking": "TypeScript"
}
```

---

## 3. アーキテクチャ詳細

### 3.1 ディレクトリ構造

```
desktop-app/
├── src/
│   ├── main/                    # Electron メインプロセス
│   │   ├── main.ts             # アプリケーションエントリーポイント
│   │   ├── preload.ts          # プリロードスクリプト
│   │   └── ipc/                # IPC通信ハンドラー
│   │       ├── auth.ts         # 認証関連
│   │       ├── database.ts     # データベース操作
│   │       ├── files.ts        # ファイル操作
│   │       └── ai.ts           # AI連携
│   │
│   ├── renderer/               # Electron レンダラープロセス
│   │   ├── components/         # React コンポーネント
│   │   │   ├── auth/          # 認証関連
│   │   │   ├── dashboard/     # ダッシュボード
│   │   │   ├── inspection/    # 検査関連
│   │   │   ├── ocr/           # OCR処理
│   │   │   ├── master-data/   # マスターデータ
│   │   │   └── ui/            # 共通UI
│   │   ├── hooks/             # カスタムフック
│   │   ├── stores/            # 状態管理
│   │   ├── services/          # API サービス
│   │   ├── utils/             # ユーティリティ
│   │   └── types/             # 型定義
│   │
│   ├── shared/                # 共通コード
│   │   ├── types/             # 型定義
│   │   ├── constants/         # 定数
│   │   └── utils/             # ユーティリティ
│   │
│   └── database/              # データベース関連
│       ├── schema/            # Prisma スキーマ
│       ├── migrations/         # マイグレーション
│       └── seed/              # シードデータ
│
├── assets/                     # 静的アセット
├── build/                      # ビルド成果物
├── dist/                      # 配布用パッケージ
└── docs/                      # ドキュメント
```

### 3.2 データベース設計

```sql
-- SQLite データベーススキーマ
-- 現在のSupabaseスキーマをSQLiteに移植

-- ユーザー管理
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 会社・組織
CREATE TABLE companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 検査記録
CREATE TABLE acceptance_inspection_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_grade TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  created_by INTEGER REFERENCES users(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ファイル管理
CREATE TABLE uploaded_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  record_id INTEGER REFERENCES acceptance_inspection_records(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- マスターデータ
CREATE TABLE acceptance_standards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_grade TEXT UNIQUE NOT NULL,
  measurement_locations JSONB,
  appearance_items JSONB,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## 4. データフロー

### 4.1 ファイルアップロード → OCR処理

```
ユーザー操作
    ↓
Electron File Dialog
    ↓
ローカルファイルシステム保存
    ↓
SQLite ファイルメタデータ保存
    ↓
Gemini API OCR処理
    ↓
SQLite OCR結果保存
    ↓
UI 結果表示
```

### 4.2 検査記録作成 → AI判定

```
マスターデータ選択
    ↓
検査記録作成
    ↓
ファイルアップロード
    ↓
OCR処理
    ↓
AI判定 (Gemini API)
    ↓
結果保存・表示
```

### 4.3 データ同期（オプション）

```
ローカルSQLite
    ↓
バックアップファイル生成
    ↓
クラウドストレージ同期 (オプション)
    ↓
他端末での復元
```

---

## 5. 実装方針

### 5.1 段階的移行戦略

#### Phase 1: 基盤構築
- [ ] Electron + React 環境構築
- [ ] SQLite データベース設計・実装
- [ ] 基本的な認証システム
- [ ] ファイル管理システム

#### Phase 2: コア機能移植
- [ ] 検査記録管理機能
- [ ] OCR処理機能
- [ ] マスターデータ管理
- [ ] AI判定機能

#### Phase 3: UI/UX最適化
- [ ] デスクトップ向けUI調整
- [ ] キーボードショートカット
- [ ] ドラッグ&ドロップ対応
- [ ] オフライン対応

#### Phase 4: 高度な機能
- [ ] データエクスポート/インポート
- [ ] バックアップ/復元機能
- [ ] マルチユーザー対応
- [ ] プラグインシステム

### 5.2 技術的考慮事項

#### セキュリティ
- ローカルデータの暗号化
- JWT認証の実装
- ファイルアクセス権限管理

#### パフォーマンス
- SQLite インデックス最適化
- 画像処理の最適化
- メモリ使用量の監視

#### ユーザビリティ
- オフライン動作の保証
- 直感的なファイル操作
- キーボードナビゲーション

#### 保守性
- モジュラー設計
- 型安全性の確保
- テストカバレッジの維持

---

## 6. メリット・デメリット

### 6.1 デスクトップアプリ化のメリット

- **オフライン動作**: インターネット接続不要
- **高速処理**: ローカル処理による高速化
- **データプライバシー**: データがローカルに保存
- **カスタマイズ性**: システム設定の柔軟性
- **統合性**: OS機能との連携

### 6.2 デメリット・課題

- **配布・更新**: インストーラー配布が必要
- **マルチプラットフォーム**: OS別ビルドが必要
- **データ同期**: 複数端末間の同期が複雑
- **セキュリティ**: ローカルデータの保護
- **開発コスト**: ネイティブ機能の実装

---

## 7. 推奨実装順序

1. **プロトタイプ開発** (2-3週間)
   - 基本的なElectron + React環境
   - 簡単なファイルアップロード機能
   - SQLite基本操作

2. **コア機能実装** (4-6週間)
   - 現在のWebアプリ機能の移植
   - OCR処理の統合
   - AI判定機能の実装

3. **UI/UX最適化** (2-3週間)
   - デスクトップ向けUI調整
   - パフォーマンス最適化
   - ユーザビリティ向上

4. **テスト・配布準備** (1-2週間)
   - 包括的テスト
   - インストーラー作成
   - ドキュメント整備

---

この構成により、現在のWebアプリケーションの機能を維持しながら、デスクトップアプリとしての利点を活用できるシステムを構築できます。



