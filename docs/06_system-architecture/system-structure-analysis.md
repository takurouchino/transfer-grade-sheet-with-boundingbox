# システム構造分析レポート

## 概要

本ドキュメントは、OCR検査記録照合アプリケーション（transfer-grade-sheet）のシステム構造とファイル・フォルダの相関関係を詳細に分析した結果をまとめています。

## プロジェクト基本情報

- **プロジェクト名**: transfer-grade-sheet
- **バージョン**: 0.1.0
- **フレームワーク**: Next.js 15.4.6
- **データベース**: Supabase
- **認証**: Supabase Auth
- **UI**: Shadcn/ui + Tailwind CSS

## システム全体アーキテクチャ

### 1. フロントエンド構造

```
app/
├── (dashboard)/          # ダッシュボード関連ページ
│   └── issues/          # 課題管理
├── api/                  # API エンドポイント
└── layout.tsx           # ルートレイアウト
```

### 2. コンポーネント構造

```
components/
├── admin/               # 管理者機能
├── auth/               # 認証関連
├── dashboard/          # ダッシュボード
├── file-upload/        # ファイルアップロード
├── inspection/         # 検査関連
├── issues/            # 課題管理
├── layout/            # レイアウト
├── llm/               # LLM機能
├── management/        # 管理機能
├── master-data/       # マスターデータ
├── ocr/               # OCR処理
├── pdf/               # PDF生成
├── ui/                # UIコンポーネント
├── validation/        # バリデーション
└── workflow/          # ワークフロー
```

### 3. データベース構造

#### 3.1 コアテーブル（001_create_core_tables.sql）

**ユーザー管理系**
- `companies`: 会社・組織マスタ
- `user_profiles`: ユーザープロファイル

**ファイル管理系**
- `uploaded_files`: アップロードファイル管理

**システム管理系**
- `system_config`: システム設定
- `audit_logs`: 監査ログ

#### 3.2 拡張テーブル（20241220_add_ai_judgment_fields.sql）

**AI判定機能**
- `acceptance_inspection_records`: AI判定関連フィールド追加

## ファイル・フォルダ相関関係

### 1. 認証フロー

```
app/layout.tsx
└── AuthProvider (components/auth/auth-provider.tsx)
    ├── AuthForm (components/auth/auth-form.tsx)
    └── Dashboard (components/dashboard/dashboard.tsx)
```

### 2. 検査記録管理フロー

```
components/inspection/
├── new-inspection-wizard-v2.tsx    # 新規検査記録作成
├── inspection-records-list.tsx     # 検査記録一覧
├── inspection-record-detail.tsx    # 検査記録詳細
└── inspection-record-viewer-v2.tsx # 検査記録ビューア

app/api/inspection-records/
├── route.ts                        # 検査記録CRUD
├── [id]/route.ts                   # 個別検査記録操作
├── [id]/ai-judgment/route.ts       # AI判定
└── [id]/export-pdf/route.ts        # PDF出力
```

### 3. OCR処理フロー

```
components/ocr/
├── ocr-processor.tsx               # OCR処理メイン
├── ocr-results-viewer.tsx          # OCR結果表示
└── ocr-result-editor.tsx          # OCR結果編集

app/api/ocr/
├── extract/route.ts                # OCR抽出
├── extract-v2/route.ts             # OCR抽出v2
└── results/route.ts                # OCR結果取得
```

### 4. マスターデータ管理

```
components/master-data/
├── master-data-manager.tsx         # マスターデータ管理
├── measurement-location-manager.tsx # 測定箇所管理
└── part-item-manager.tsx          # 部品項目管理

app/api/master-data/
├── route.ts                        # マスターデータCRUD
├── import/route.ts                 # インポート
└── export/route.ts                 # エクスポート
```

### 5. 管理者機能

```
components/admin/
├── admin-dashboard.tsx             # 管理者ダッシュボード
├── audit-log-viewer.tsx           # 監査ログ表示
└── system-settings.tsx             # システム設定

app/api/admin/
├── audit-logs/route.ts            # 監査ログAPI
├── system-config/route.ts         # システム設定API
└── users/route.ts                 # ユーザー管理API
```

## データフロー分析

### 1. ファイルアップロード → OCR処理

```
file-upload-zone.tsx
    ↓
app/api/files/upload/route.ts
    ↓
uploaded_files テーブル
    ↓
app/api/ocr/extract/route.ts
    ↓
ocr_extracted_data (JSONB)
```

### 2. 検査記録作成 → AI判定

```
new-inspection-wizard-v2.tsx
    ↓
app/api/inspection-records/route.ts
    ↓
acceptance_inspection_records テーブル
    ↓
app/api/inspection-records/[id]/ai-judgment/route.ts
    ↓
ai_judgment_result (JSONB)
```

### 3. マスターデータ管理

```
master-data-manager.tsx
    ↓
app/api/master-data/route.ts
    ↓
acceptance_standards テーブル
    ↓
measurement_locations テーブル
    ↓
appearance_inspection_items テーブル
```

## 型定義の構造

### 1. データベース型（lib/types/）

```
lib/types/
├── database.ts                     # 基本データベース型
├── database-v2.ts                 # v2データベース型
├── inspection-records.ts          # 検査記録型
├── ocr.ts                         # OCR関連型
├── issues.ts                      # 課題管理型
└── supabase.ts                    # Supabase型定義
```

### 2. 型の継承関係

```
Database (database-v2.ts)
├── Company
├── UserProfile
├── UploadedFile
├── AcceptanceStandard
├── MeasurementLocation
├── AppearanceInspectionItem
├── PartItem
├── AcceptanceInspectionRecord
├── DimensionMeasurementResult
├── AppearanceInspectionResult
├── SystemConfig
└── AuditLog
```

## API エンドポイント構造

### 1. RESTful API設計

```
app/api/
├── admin/                         # 管理者API
├── appearance-items/              # 外観検査項目API
├── appearance-results/             # 外観検査結果API
├── dimension-results/              # 寸法測定結果API
├── files/                         # ファイル管理API
├── inspection-records/            # 検査記録API
├── inspection-reports/            # 検査成績表API
├── issues/                        # 課題管理API
├── llm/                          # LLM API
├── master-data/                   # マスターデータAPI
├── measurement-locations/         # 測定箇所API
├── ocr/                          # OCR API
└── tolerance-validation/          # 公差バリデーションAPI
```

### 2. API設計パターン

- **GET**: データ取得
- **POST**: データ作成
- **PUT/PATCH**: データ更新
- **DELETE**: データ削除

## セキュリティ・認証

### 1. 認証フロー

```
AuthProvider (Supabase Auth)
├── ログイン/サインアップ
├── セッション管理
├── 権限管理（admin, inspector, operator, viewer）
└── 監査ログ記録
```

### 2. 権限ベースアクセス制御

- **admin**: 全機能アクセス
- **inspector**: 検査関連機能
- **operator**: 操作機能
- **viewer**: 閲覧のみ

## パフォーマンス最適化

### 1. データベース最適化

- インデックス設計
- JSONB型の活用
- トリガーによる自動更新

### 2. フロントエンド最適化

- Server Components活用
- クライアントサイドレンダリング最小化
- 適切なキャッシュ戦略

## 今後の拡張性

### 1. モジュール化設計

- 機能別コンポーネント分離
- API エンドポイントの独立性
- 型定義の再利用性

### 2. スケーラビリティ

- マイクロサービス化の準備
- データベース正規化
- キャッシュ戦略の拡張

## まとめ

本システムは、OCR検査記録照合アプリケーションとして、以下の特徴を持つ構造化されたアーキテクチャを採用しています：

1. **モジュラー設計**: 機能別に分離されたコンポーネントとAPI
2. **型安全性**: TypeScriptによる厳密な型定義
3. **スケーラビリティ**: 拡張可能なデータベース設計
4. **セキュリティ**: 認証・認可の適切な実装
5. **保守性**: 明確な責任分離とドキュメント化

この構造により、検査プロセスの自動化と効率化を実現し、将来的な機能拡張にも対応できる基盤を提供しています。
