# ドキュメント構成

このディレクトリには、OCR検査記録照合アプリケーションの各種ドキュメントが格納されています。

## 📁 フォルダ構成

### 01_requirements/ - 要件定義
プロジェクトの要件定義書類

- `requirement.md` - 初期要件定義
- `requirement.pdf` - 初期要件定義（PDF版）
- `system-requirements-specification.md` - システム要件仕様書
- `additional-requirements-specification.md` - 追加改善要件定義書（v2.0）

### 02_plans/ - 計画・進捗管理
開発計画、進捗状況、実装完了報告

- `improvement-plan-v2.md` - 改善計画書（v2.0）★最新
- `development-process.md` - 開発プロセス
- `development-progress.md` - 開発進捗状況
- `feature-1-1-implementation-plan.md` - 機能1-1実装計画
- `issue-management-development-plan.md` - 課題管理開発計画
- `issue-management-implementation-complete.md` - 課題管理実装完了報告

### 03_architecture/ - アーキテクチャ・設計
システムアーキテクチャ、データベース設計、設計ガイドライン

- `system-architecture-diagram.md` - システムアーキテクチャ図
- `database-design-specification.md` - データベース設計書
- `database-er-diagram.md` - データベースER図
- `design-guideline.md` - 設計ガイドライン

### 04_api/ - API仕様
REST API仕様書

- `api-specification.md` - API仕様書
- `api-specification-complete.md` - API仕様書（完全版）

### 05_specifications/ - 詳細仕様
データフロー、シーケンス図、技術実装詳細

- `ocr-data-flow-specification.md` - OCRデータフロー仕様
- `sequence-diagrams.md` - シーケンス図
- `technical-implementation-details.md` - 技術実装詳細
- `nextjs-build-output-guide.md` - Next.js `.next`フォルダガイド

---

## 📌 推奨閲覧順序

### 新規メンバー向け
1. `01_requirements/requirement.md` - プロジェクト概要を理解
2. `01_requirements/additional-requirements-specification.md` - 最新の要件を確認
3. `02_plans/improvement-plan-v2.md` - 改善計画を把握
4. `03_architecture/system-architecture-diagram.md` - システム全体像を理解
5. `03_architecture/database-design-specification.md` - データ構造を把握

### 実装担当者向け
1. `02_plans/improvement-plan-v2.md` - 実装計画を確認
2. `04_api/api-specification-complete.md` - API仕様を参照
3. `05_specifications/technical-implementation-details.md` - 技術詳細を確認
4. `03_architecture/database-design-specification.md` - DB設計を確認

### レビュー担当者向け
1. `01_requirements/additional-requirements-specification.md` - 要件との整合性確認
2. `02_plans/development-progress.md` - 進捗状況を確認
3. `05_specifications/sequence-diagrams.md` - データフローを確認

---

## 🔄 更新履歴

| 日付 | 更新内容 |
|------|---------|
| 2025/10/05 | ドキュメントをカテゴリ別フォルダに整理 |
| 2025/10/03 | 改善計画書v2.0、追加改善要件定義書を追加 |

---

## 📝 ドキュメント管理ルール

1. **命名規則**: `[カテゴリ]-[内容]-[バージョン].md`
2. **バージョン管理**: 重要な変更時はバージョン番号を付与
3. **更新時**: 各ドキュメントの変更履歴セクションを更新
4. **レビュー**: 重要ドキュメントは必ずレビューを実施

---

**最終更新**: 2025年10月5日

