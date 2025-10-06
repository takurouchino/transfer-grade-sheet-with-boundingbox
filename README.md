# OCR検査記録照合アプリケーション v2.0

検査成績表をOCRで読み取り、マスタデータと照合するシステム

---

## 🚀 主要機能

### v2.0 の新機能
- ✅ **動的な測定箇所管理**: A～Zに限定せず、任意の数の測定箇所に対応
- ✅ **動的な外観検査項目**: 製品ごとに異なる外観検査項目に対応
- ✅ **CSVインポート/エクスポート**: マスタデータの一括管理
- ✅ **新UI**: 上下配置（上部: OCR操作、下部: データ表示）
- ✅ **FB機能**: AI精度改善のためのフィードバック記録
- ✅ **正規化されたDB**: パフォーマンスとデータ整合性を向上

---

## 📋 技術スタック

- **フロントエンド**: Next.js 15 (App Router), React 19, TypeScript
- **UI**: Shadcn/ui, Tailwind CSS, Radix UI
- **バックエンド**: Supabase (PostgreSQL 15.x)
- **OCR**: Google Gemini API (gemini-2.0-flash-exp)
- **デプロイ**: Vercel

---

## 🛠️ セットアップ

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. 環境変数の設定

`.env.local` ファイルを作成：

```env
NEXT_PUBLIC_SUPABASE_URL=https://pdvogiqutjijgfsjkahp.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
GEMINI_API_KEY=your-gemini-api-key
```

### 3. データベースセットアップ

Supabaseのマイグレーションは既に実行済みです。

### 4. 開発サーバー起動

```bash
npm run dev
```

http://localhost:3000 でアクセス

---

## 📁 プロジェクト構造

```
transfer-grade-sheet/
├── app/                    # Next.js App Router
│   ├── api/               # APIルート
│   │   ├── measurement-locations/   # 測定箇所API
│   │   ├── appearance-items/        # 外観検査項目API
│   │   ├── dimension-results/       # 寸法測定結果API
│   │   ├── appearance-results/      # 外観検査結果API
│   │   ├── master-data/            # マスタデータAPI
│   │   ├── inspection-records/     # 検査記録API
│   │   └── ocr/                    # OCR処理API
│   └── (dashboard)/       # ダッシュボードページ
│
├── components/            # Reactコンポーネント
│   ├── inspection/       # 検査記録関連
│   │   ├── inspection-record-viewer-v2.tsx
│   │   ├── ocr-operation-panel.tsx
│   │   ├── basic-info-section.tsx
│   │   ├── dimension-results-section.tsx
│   │   └── appearance-results-section.tsx
│   ├── master-data/      # マスタデータ管理
│   │   ├── measurement-location-manager.tsx
│   │   ├── csv-import-modal.tsx
│   │   └── csv-export-modal.tsx
│   └── ui/               # 共通UIコンポーネント
│
├── lib/                  # ユーティリティ
│   ├── ai/              # AI・OCR処理
│   │   ├── dynamic-ocr-prompt-generator.ts
│   │   └── inspection-report-ocr-v2.ts
│   ├── types/           # 型定義
│   │   └── database-v2.ts
│   └── supabase/        # Supabase クライアント
│
├── docs/                # ドキュメント
│   ├── 01_requirements/ # 要件定義
│   ├── 02_plans/        # 計画・進捗
│   ├── 03_architecture/ # アーキテクチャ
│   ├── 04_api/          # API仕様
│   └── 05_specifications/ # 詳細仕様
│
└── supabase/
    └── migrations/      # データベースマイグレーション
```

---

## 🎯 使い方

### 1. マスタデータの登録

**個別登録:**
1. 管理者でログイン
2. 「マスタデータ管理」画面
3. 「新規作成」ボタン
4. 製品グレード、測定箇所、外観検査項目を入力
5. 保存

**CSV一括登録:**
1. 「CSVインポート」ボタン
2. CSVファイルを選択
3. プレビュー確認
4. 「インポート実行」

### 2. 検査記録の作成

1. 「新規検査記録」ボタン
2. **マスタ（製品グレード）を選択** ← 重要！
3. 検査者名・検査日を入力
4. 「検査記録を開始」

### 3. OCR処理

1. 検査記録詳細画面が表示される
2. 上部のOCR操作パネルでファイルをアップロード
3. 「OCR処理開始」ボタン
4. 下部のタブで結果を確認

### 4. データ修正

- 基本情報タブ: 照合結果を確認
- 寸法測定タブ: セルをダブルクリックで編集
- 外観検査タブ: ドロップダウンで選択

### 5. フィードバック入力

- FB列の💬アイコンをクリック
- 修正理由、詳細、改善提案を入力

### 6. 承認

- 「承認」ボタンで確定
- 「差し戻し」ボタンで要修正

---

## 📚 ドキュメント

詳細なドキュメントは `docs/` フォルダを参照してください：

- [要件定義書](docs/01_requirements/additional-requirements-specification.md)
- [改善計画書](docs/02_plans/improvement-plan-v2.md)
- [ビジネスロジック仕様](docs/02_plans/current-business-logic-specification.md)
- [API仕様書](docs/04_api/api-specification-complete.md)

---

## 🧪 テスト

```bash
# リンターチェック
npm run lint

# ビルドテスト
npm run build
```

---

## 🚢 デプロイ

### Vercel（推奨）

```bash
# Vercel CLIのインストール
npm i -g vercel

# デプロイ
vercel --prod
```

環境変数をVercelダッシュボードで設定してください。

---

## 📝 変更履歴

### v2.0 (2025-10-05)
- データベースを完全新規構築
- 動的な測定箇所・外観検査項目に対応
- CSVインポート/エクスポート機能追加
- UI を上下配置に変更
- フィードバック機能追加

---

## 👥 開発チーム

- システムアーキテクト: AI Assistant
- データベース設計: AI Assistant
- API開発: AI Assistant
- UI開発: AI Assistant

---

## 📄 ライセンス

Private

---

**最終更新**: 2025年10月5日