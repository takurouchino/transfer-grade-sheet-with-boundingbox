# Next.js ビルド成果物ガイド（.nextフォルダ）

**作成日**: 2025年10月5日  
**対象**: Next.js 14.x (App Router)

---

## 目次

1. [.nextフォルダとは](#1-nextフォルダとは)
2. [フォルダ構成](#2-フォルダ構成)
3. [各ファイル・フォルダの詳細](#3-各ファイルフォルダの詳細)
4. [.nextフォルダの扱い方](#4-nextフォルダの扱い方)
5. [トラブルシューティング](#5-トラブルシューティング)

---

## 1. .nextフォルダとは

### 概要

`.next`フォルダは、Next.jsのビルドプロセスによって自動生成される**ビルド成果物（ビルドアーティファクト）**を格納するディレクトリです。

### 特徴

- 🔨 **自動生成**: `npm run dev` または `npm run build` を実行すると自動的に作成される
- 🚫 **Git管理外**: `.gitignore`に含まれており、Gitで管理しない（各環境で生成するため）
- 🔄 **再生成可能**: 削除しても次回ビルド時に再生成される
- 📦 **プロダクション**: 本番環境では`npm run build`で生成されたものを使用

---

## 2. フォルダ構成

```
.next/
├── cache/                      # ビルドキャッシュ
├── server/                     # サーバーサイド成果物
├── static/                     # 静的アセット
├── types/                      # TypeScript型定義（自動生成）
├── app-build-manifest.json     # App Routerのビルドマニフェスト
├── build-manifest.json         # ビルドマニフェスト
├── package.json                # Next.js内部用のpackage.json
├── prerender-manifest.json     # プリレンダリング情報
├── react-loadable-manifest.json # React Loadableマニフェスト
├── routes-manifest.json        # ルーティング情報
└── trace                       # ビルドトレース情報
```

---

## 3. 各ファイル・フォルダの詳細

### 📁 cache/

**役割**: ビルドの高速化のためのキャッシュ

**内容**:
- Webpackのビルドキャッシュ
- SWC（高速JavaScriptコンパイラ）のキャッシュ
- ESLintのキャッシュ

**特徴**:
- 2回目以降のビルドが高速になる
- 削除しても問題ないが、次回ビルドが遅くなる
- 開発環境・本番環境で共用される

**サイズ**: 通常 100MB～数GB（プロジェクト規模による）

---

### 📁 server/

**役割**: サーバーサイドで実行されるコード

**内容**:
- サーバーコンポーネントのビルド済みコード
- APIルートのビルド済みコード
- Server Actionsのコード
- ミドルウェアのコード

**重要なファイル**:
```
server/
├── app/                    # App Routerのサーバーコード
├── chunks/                 # コードスプリッティングされたチャンク
├── pages/                  # APIルートのコード
└── middleware.js           # ミドルウェア（存在する場合）
```

**実行場所**: サーバー側（Node.js環境）

---

### 📁 static/

**役割**: 静的アセットとクライアントサイドのJavaScript

**内容**:
- クライアントサイドのJavaScriptバンドル
- CSSファイル
- チャンクファイル（コード分割されたファイル）
- フォントファイル
- Next.jsの内部マニフェスト

**重要なサブフォルダ**:
```
static/
├── chunks/                 # JavaScriptチャンク
│   ├── app/               # App Routerのクライアントコード
│   ├── pages/             # ページコンポーネント
│   └── webpack-*.js       # Webpackランタイム
├── css/                   # CSSファイル
├── media/                 # 画像等のメディアファイル
└── [build-id]/            # ビルドIDごとのフォルダ
```

**アクセス**: ブラウザからHTTPで取得される

---

### 📁 types/

**役割**: Next.jsが自動生成するTypeScript型定義

**内容**:
- App Routerのルート型定義
- ページパラメータの型定義
- 動的ルートの型定義

**例**:
```typescript
// .next/types/app/page.d.ts
export interface PageProps {
  params: { id: string };
  searchParams: { [key: string]: string | string[] | undefined };
}
```

**使用例**:
```typescript
// app/items/[id]/page.tsx
import { PageProps } from '.next/types/app/items/[id]/page';

export default function Page({ params }: PageProps) {
  // params.id は型安全
}
```

---

### 📄 app-build-manifest.json

**役割**: App Router（`app/`ディレクトリ）のビルド情報

**内容**:
- 各ルートのクライアントサイドJavaScriptファイルパス
- ページごとの依存関係
- 動的インポートの情報

**サンプル**:
```json
{
  "pages": {
    "/": ["static/chunks/app/page-*.js"],
    "/dashboard": ["static/chunks/app/dashboard/page-*.js"]
  }
}
```

**用途**: Next.jsランタイムがページ遷移時に必要なJSファイルをロードする

---

### 📄 build-manifest.json

**役割**: Pages Router（`pages/`ディレクトリ）のビルド情報

**内容**:
- 各ページのJavaScriptファイルパス
- 共通チャンクの情報
- ページごとのCSSファイルパス

**注意**: 本プロジェクトは主にApp Routerを使用しているため、このファイルは最小限

---

### 📄 routes-manifest.json

**役割**: ルーティング設定のマニフェスト

**内容**:
```json
{
  "version": 3,
  "pages404": true,
  "basePath": "",
  "redirects": [],
  "rewrites": [],
  "headers": [],
  "dynamicRoutes": [
    {
      "page": "/issues/[id]",
      "regex": "^/issues/([^/]+?)(?:/)?$"
    }
  ],
  "dataRoutes": []
}
```

**用途**:
- リダイレクト設定
- リライト設定
- ヘッダー設定
- 動的ルートのパターンマッチング

---

### 📄 prerender-manifest.json

**役割**: 静的生成（SSG）されたページの情報

**内容**:
```json
{
  "version": 4,
  "routes": {
    "/": {
      "initialRevalidateSeconds": false,
      "srcRoute": null,
      "dataRoute": null
    }
  },
  "dynamicRoutes": {},
  "notFoundRoutes": [],
  "preview": {
    "previewModeId": "...",
    "previewModeSigningKey": "...",
    "previewModeEncryptionKey": "..."
  }
}
```

**用途**:
- ISR（Incremental Static Regeneration）の再検証時間
- プレビューモードの設定
- 静的ページのリスト

---

### 📄 react-loadable-manifest.json

**役割**: React Loadable（動的インポート）のマニフェスト

**内容**:
- 動的インポートされるコンポーネントのチャンクファイルマッピング
- サーバーサイドレンダリング時に必要なチャンク情報

**用途**: SSR時に動的インポートされたコンポーネントを正しくロードする

---

### 📄 trace

**役割**: ビルドプロセスのトレース情報

**内容**:
- ビルド時間の詳細
- 各ステップのパフォーマンス情報
- 依存関係のトレース

**サイズ**: 通常1MB前後

**用途**: パフォーマンス分析、ビルド最適化

---

## 4. .nextフォルダの扱い方

### ✅ 通常の運用

#### 開発時
```bash
# 開発サーバー起動（.nextフォルダを自動生成）
npm run dev

# 自動的に .next フォルダが作成・更新される
```

#### 本番ビルド時
```bash
# 本番用ビルド
npm run build

# 本番用サーバー起動
npm run start
```

### 🗑️ .nextフォルダを削除すべきとき

以下の場合、`.next`フォルダを削除して再ビルドすることで問題が解決することがあります：

1. **ビルドエラーが発生**
   ```bash
   rm -rf .next
   npm run dev
   ```

2. **キャッシュが原因で古いコードが実行される**
   ```bash
   rm -rf .next
   npm run build
   ```

3. **Next.jsのバージョンアップ後**
   ```bash
   rm -rf .next
   npm install
   npm run dev
   ```

4. **ディスク容量を確保したい**
   ```bash
   # 開発を一時停止する場合
   rm -rf .next
   
   # 次回 npm run dev で再生成される
   ```

### 🚫 やってはいけないこと

❌ `.next`フォルダをGitにコミットする
```bash
# .gitignore に必ず含める
.next/
```

❌ `.next`フォルダを手動で編集する
```
# ビルドプロセスで上書きされるため無意味
```

❌ `.next`フォルダを本番環境にデプロイ前にコピーする
```
# 各環境で npm run build を実行すべき
```

---

## 5. トラブルシューティング

### 問題1: ビルドが遅い

**原因**: キャッシュが肥大化している

**解決策**:
```bash
# cacheフォルダのみ削除
rm -rf .next/cache

# または .next 全体を削除
rm -rf .next

npm run dev
```

### 問題2: 変更が反映されない

**原因**: キャッシュが古い状態で残っている

**解決策**:
```bash
# .nextフォルダを完全削除
rm -rf .next

# node_modulesも疑わしい場合
rm -rf node_modules .next
npm install
npm run dev
```

### 問題3: 型エラーが出る

**原因**: `.next/types`の型定義が古い

**解決策**:
```bash
# typesフォルダのみ削除
rm -rf .next/types

# 開発サーバーを再起動
npm run dev
```

### 問題4: ディスク容量不足

**原因**: `.next/cache`が数GBになっている

**解決策**:
```bash
# キャッシュフォルダのサイズ確認
du -sh .next/cache

# キャッシュ削除
rm -rf .next/cache

# または .next 全体を削除
rm -rf .next
```

### 問題5: 本番環境でのエラー

**原因**: 開発環境のビルドが残っている

**解決策**:
```bash
# クリーンビルド
rm -rf .next
npm run build
npm run start
```

---

## 6. プロジェクト固有の注意点

### 本プロジェクトでの.nextフォルダ

**使用しているNext.jsバージョン**: 14.x（App Router）

**主要な特徴**:
- App Router（`app/`ディレクトリ）を使用
- Server Componentsがデフォルト
- TypeScript使用（`.next/types`が重要）

**推奨される管理方法**:
```bash
# 開発開始時
npm run dev

# エラー時のクリーンビルド
npm run clean:next
npm run dev

# 本番ビルド（Vercelが自動実行）
npm run build
```

**package.jsonに追加推奨スクリプト**:
```json
{
  "scripts": {
    "clean:next": "rm -rf .next",
    "clean:all": "rm -rf .next node_modules",
    "rebuild": "npm run clean:next && npm run build"
  }
}
```

---

## 7. まとめ

### 覚えておくべきポイント

| 項目 | 内容 |
|------|------|
| **正体** | Next.jsのビルド成果物 |
| **作成タイミング** | `npm run dev` または `npm run build` 時 |
| **Git管理** | 不要（.gitignoreに含める） |
| **削除** | いつでも削除可能（再生成される） |
| **編集** | 絶対にしない（自動生成されるため） |
| **トラブル時** | 削除して再ビルドが基本 |

### 重要なフォルダ

1. **cache/** - ビルド高速化（削除推奨時：ビルドが遅い・おかしい時）
2. **server/** - サーバーコード（本番環境で使用）
3. **static/** - クライアントコード（ブラウザで実行）
4. **types/** - TypeScript型定義（型エラー時に削除）

---

**最終更新**: 2025年10月5日  
**関連ドキュメント**:
- [Next.js公式ドキュメント - Build Output](https://nextjs.org/docs/app/building-your-application)
- [開発プロセス](../02_plans/development-process.md)


