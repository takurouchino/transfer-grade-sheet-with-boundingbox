# デスクトップアプリ化技術スタック詳細

**作成日**: 2025年1月7日  
**バージョン**: 1.0  
**対象**: transfer-grade-sheet デスクトップアプリ化

---

## 目次

1. [技術スタック概要](#1-技術スタック概要)
2. [フロントエンド技術](#2-フロントエンド技術)
3. [バックエンド技術](#3-バックエンド技術)
4. [データベース技術](#4-データベース技術)
5. [開発・ビルド技術](#5-開発ビルド技術)
6. [外部連携技術](#6-外部連携技術)

---

## 1. 技術スタック概要

### 1.1 現在のWebアプリ vs デスクトップアプリ

| カテゴリ | Webアプリ | デスクトップアプリ | 変更理由 |
|----------|-----------|-------------------|----------|
| **フロントエンド** | Next.js 15 + React 19 | Electron + React 18 | デスクトップ環境対応 |
| **バックエンド** | Next.js API Routes | Express.js + Node.js | 独立したサーバープロセス |
| **データベース** | Supabase (PostgreSQL) | SQLite3 + Prisma | ローカルデータベース |
| **認証** | Supabase Auth | JWT + bcrypt | ローカル認証システム |
| **ファイル保存** | Supabase Storage | ローカルファイルシステム | オフライン対応 |
| **AI連携** | Gemini API | Gemini API | 外部API（変更なし） |
| **状態管理** | React State | Zustand | 軽量な状態管理 |
| **ルーティング** | Next.js Router | React Router | クライアントサイドルーティング |
| **スタイリング** | Tailwind CSS | Tailwind CSS | 継続使用 |
| **型安全性** | TypeScript | TypeScript | 継続使用 |

---

## 2. フロントエンド技術

### 2.1 Electron フレームワーク

```json
{
  "electron": "^28.0.0",
  "electron-builder": "^24.6.4",
  "electron-updater": "^6.1.7"
}
```

**特徴:**
- クロスプラットフォーム対応 (Windows, macOS, Linux)
- ネイティブAPIアクセス
- メインプロセス・レンダラープロセス分離
- IPC通信による安全なプロセス間通信

### 2.2 React エコシステム

```json
{
  "react": "^18.2.0",
  "react-dom": "^18.2.0",
  "react-router-dom": "^6.20.1",
  "react-hook-form": "^7.48.2",
  "zustand": "^4.4.7"
}
```

**主要ライブラリ:**
- **React Router**: クライアントサイドルーティング
- **React Hook Form**: フォーム管理
- **Zustand**: 軽量状態管理
- **React Query**: サーバー状態管理（オプション）

### 2.3 UI コンポーネント

```json
{
  "tailwindcss": "^3.4.1",
  "lucide-react": "^0.446.0",
  "@radix-ui/react-*": "^1.x.x",
  "class-variance-authority": "^0.7.1",
  "clsx": "^2.1.1",
  "tailwind-merge": "^3.3.1"
}
```

**継続使用:**
- Shadcn/ui コンポーネント
- Tailwind CSS スタイリング
- Radix UI プリミティブ
- Lucide React アイコン

### 2.4 デスクトップ特化ライブラリ

```json
{
  "electron-store": "^8.1.0",
  "electron-log": "^5.0.1",
  "electron-updater": "^6.1.7",
  "electron-window-state": "^5.0.3"
}
```

**機能:**
- **electron-store**: アプリケーション設定保存
- **electron-log**: ログ管理
- **electron-updater**: 自動更新機能
- **electron-window-state**: ウィンドウ状態管理

---

## 3. バックエンド技術

### 3.1 Node.js ランタイム

```json
{
  "node": ">=18.0.0",
  "express": "^4.18.2",
  "cors": "^2.8.5",
  "helmet": "^7.1.0",
  "compression": "^1.7.4"
}
```

**特徴:**
- 軽量なHTTPサーバー
- ミドルウェアベースのアーキテクチャ
- セキュリティヘッダー設定
- レスポンス圧縮

### 3.2 認証・セキュリティ

```json
{
  "jsonwebtoken": "^9.0.2",
  "bcryptjs": "^2.4.3",
  "express-rate-limit": "^7.1.5",
  "express-validator": "^7.0.1"
}
```

**機能:**
- JWT認証
- パスワードハッシュ化
- レート制限
- 入力値検証

### 3.3 ファイル処理

```json
{
  "sharp": "^0.33.0",
  "pdf-lib": "^1.17.1",
  "multer": "^1.4.5-lts.1",
  "mime-types": "^2.1.35"
}
```

**機能:**
- 画像処理・リサイズ
- PDF操作
- ファイルアップロード
- MIMEタイプ検出

---

## 4. データベース技術

### 4.1 SQLite3

```json
{
  "sqlite3": "^5.1.6",
  "better-sqlite3": "^9.2.2"
}
```

**特徴:**
- 軽量・高速
- ファイルベース
- トランザクション対応
- インデックス最適化

### 4.2 Prisma ORM

```json
{
  "prisma": "^5.7.1",
  "@prisma/client": "^5.7.1"
}
```

**機能:**
- 型安全なデータベースアクセス
- マイグレーション管理
- クエリビルダー
- スキーマ管理

### 4.3 データベーススキーマ例

```prisma
// schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  password  String
  role      String   @default("viewer")
  createdAt DateTime @default(now())
  
  inspectionRecords InspectionRecord[]
}

model InspectionRecord {
  id           Int      @id @default(autoincrement())
  productGrade String
  status       String   @default("draft")
  createdBy    Int
  createdAt    DateTime @default(now())
  
  user         User     @relation(fields: [createdBy], references: [id])
  files        File[]
  results      Result[]
}
```

---

## 5. 開発・ビルド技術

### 5.1 ビルドツール

```json
{
  "vite": "^5.0.8",
  "vite-plugin-electron": "^0.15.5",
  "vite-plugin-electron-renderer": "^0.14.5",
  "electron-builder": "^24.6.4"
}
```

**設定例:**
```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron'

export default defineConfig({
  plugins: [
    react(),
    electron([
      {
        entry: 'src/main/main.ts',
      },
      {
        entry: 'src/preload/preload.ts',
        onstart(options) {
          options.reload()
        },
      },
    ]),
  ],
})
```

### 5.2 開発ツール

```json
{
  "typescript": "^5.2.2",
  "eslint": "^8.49.0",
  "prettier": "^3.1.0",
  "husky": "^8.0.3",
  "lint-staged": "^15.2.0"
}
```

### 5.3 テストフレームワーク

```json
{
  "jest": "^29.7.0",
  "@testing-library/react": "^13.4.0",
  "@testing-library/jest-dom": "^6.1.4",
  "playwright": "^1.40.0"
}
```

---

## 6. 外部連携技術

### 6.1 AI連携（変更なし）

```json
{
  "@google/generative-ai": "^0.24.1"
}
```

**継続使用:**
- Google Gemini API
- OCR処理
- AI判定機能

### 6.2 オプション連携

```json
{
  "aws-sdk": "^3.470.0",
  "google-cloud-storage": "^7.7.0",
  "dropbox": "^10.35.0"
}
```

**バックアップ・同期:**
- AWS S3
- Google Cloud Storage
- Dropbox API

---

## 7. パッケージ構成例

### 7.1 package.json 完全版

```json
{
  "name": "transfer-grade-desktop",
  "version": "1.0.0",
  "description": "Transfer Grade Sheet Desktop Application",
  "main": "dist/main/main.js",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "electron:dev": "electron .",
    "electron:build": "vite build && electron-builder",
    "electron:dist": "electron-builder --publish=never",
    "test": "jest",
    "test:e2e": "playwright test",
    "lint": "eslint . --ext .ts,.tsx",
    "lint:fix": "eslint . --ext .ts,.tsx --fix",
    "format": "prettier --write .",
    "db:generate": "prisma generate",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:seed": "tsx src/database/seed.ts"
  },
  "dependencies": {
    "electron": "^28.0.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.20.1",
    "react-hook-form": "^7.48.2",
    "zustand": "^4.4.7",
    "express": "^4.18.2",
    "sqlite3": "^5.1.6",
    "prisma": "^5.7.1",
    "@prisma/client": "^5.7.1",
    "jsonwebtoken": "^9.0.2",
    "bcryptjs": "^2.4.3",
    "sharp": "^0.33.0",
    "pdf-lib": "^1.17.1",
    "@google/generative-ai": "^0.24.1",
    "tailwindcss": "^3.4.1",
    "lucide-react": "^0.446.0",
    "electron-store": "^8.1.0",
    "electron-log": "^5.0.1"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/react": "^18.2.0",
    "@types/react-dom": "^18.2.0",
    "@types/express": "^4.17.21",
    "@types/jsonwebtoken": "^9.0.5",
    "@types/bcryptjs": "^2.4.6",
    "@vitejs/plugin-react": "^4.2.0",
    "vite": "^5.0.8",
    "vite-plugin-electron": "^0.15.5",
    "electron-builder": "^24.6.4",
    "typescript": "^5.2.2",
    "eslint": "^8.49.0",
    "prettier": "^3.1.0",
    "jest": "^29.7.0",
    "@testing-library/react": "^13.4.0",
    "playwright": "^1.40.0"
  },
  "build": {
    "appId": "com.company.transfer-grade-desktop",
    "productName": "Transfer Grade Sheet",
    "directories": {
      "output": "dist-electron"
    },
    "files": [
      "dist/**/*",
      "node_modules/**/*"
    ],
    "mac": {
      "category": "public.app-category.productivity"
    },
    "win": {
      "target": "nsis"
    },
    "linux": {
      "target": "AppImage"
    }
  }
}
```

### 7.2 環境設定

```typescript
// src/shared/config/environment.ts
export const config = {
  // データベース
  database: {
    url: process.env.DATABASE_URL || 'file:./dev.db',
  },
  
  // 認証
  auth: {
    jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
    jwtExpiresIn: '7d',
  },
  
  // ファイル保存
  storage: {
    uploadPath: process.env.UPLOAD_PATH || './uploads',
    maxFileSize: 10 * 1024 * 1024, // 10MB
  },
  
  // AI連携
  ai: {
    geminiApiKey: process.env.GEMINI_API_KEY || '',
  },
  
  // アプリケーション設定
  app: {
    name: 'Transfer Grade Sheet',
    version: '1.0.0',
    port: 3001,
  }
}
```

---

## 8. 移行戦略

### 8.1 段階的移行

1. **Phase 1**: 基盤構築（2-3週間）
   - Electron環境構築
   - 基本的なUI実装
   - SQLiteデータベース設計

2. **Phase 2**: 機能移植（4-6週間）
   - 現在の機能をElectronに移植
   - ファイル処理機能実装
   - AI連携機能実装

3. **Phase 3**: 最適化（2-3週間）
   - デスクトップ向けUI調整
   - パフォーマンス最適化
   - テスト実装

4. **Phase 4**: 配布準備（1-2週間）
   - インストーラー作成
   - ドキュメント整備
   - 配布準備

### 8.2 技術的考慮事項

- **型安全性**: TypeScriptによる厳密な型チェック
- **セキュリティ**: ローカルデータの暗号化
- **パフォーマンス**: SQLite最適化
- **ユーザビリティ**: デスクトップ向けUX
- **保守性**: モジュラー設計

この技術スタックにより、現在のWebアプリケーションの機能を維持しながら、デスクトップアプリとしての利点を最大限活用できるシステムを構築できます。



