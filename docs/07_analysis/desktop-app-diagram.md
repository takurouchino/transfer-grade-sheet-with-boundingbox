# デスクトップアプリ化システム構成図

## システム全体構成図

```mermaid
graph TB
    subgraph "デスクトップアプリケーション"
        subgraph "UI Layer (Electron Renderer)"
            UI[React UI Components]
            ROUTER[React Router]
            STATE[State Management<br/>Zustand/Redux]
        end
        
        subgraph "Main Process (Electron Main)"
            MAIN[Electron Main Process]
            IPC[IPC Communication]
            NATIVE[Native APIs<br/>File System, OS]
        end
        
        subgraph "Business Logic Layer"
            API[Express.js Server]
            AUTH[Authentication<br/>JWT + bcrypt]
            FILE[File Processing<br/>Sharp, PDF-lib]
        end
        
        subgraph "Data Layer"
            DB[(SQLite Database<br/>Local Storage)]
            FS[Local File System<br/>Documents/Images]
            CACHE[Local Cache<br/>Temporary Files]
        end
    end
    
    subgraph "External Services"
        GEMINI[Google Gemini API<br/>AI Processing]
        CLOUD[Cloud Storage<br/>Optional Backup]
    end
    
    subgraph "User Environment"
        USER[User Interface]
        KEYBOARD[Keyboard Shortcuts]
        DRAG[Drag & Drop]
    end
    
    %% 接続関係
    USER --> UI
    UI --> ROUTER
    UI --> STATE
    UI --> IPC
    IPC --> MAIN
    MAIN --> NATIVE
    MAIN --> API
    API --> AUTH
    API --> FILE
    API --> DB
    API --> FS
    API --> CACHE
    API --> GEMINI
    FS --> CLOUD
    
    KEYBOARD --> UI
    DRAG --> UI
```

## データフロー図

```mermaid
sequenceDiagram
    participant U as User
    participant UI as React UI
    participant IPC as IPC
    participant API as Express API
    participant DB as SQLite
    participant FS as File System
    participant AI as Gemini API
    
    U->>UI: ファイル選択
    UI->>IPC: ファイルアップロード要求
    IPC->>API: ファイル処理要求
    API->>FS: ファイル保存
    API->>DB: メタデータ保存
    API->>AI: OCR処理要求
    AI-->>API: OCR結果
    API->>DB: OCR結果保存
    API-->>IPC: 処理完了
    IPC-->>UI: 結果表示
    UI-->>U: 結果確認
```

## アーキテクチャ比較図

```mermaid
graph LR
    subgraph "現在のWebアプリ"
        WEB_UI[Next.js UI]
        WEB_API[Next.js API]
        SUPABASE[Supabase DB]
        SUPABASE_AUTH[Supabase Auth]
        SUPABASE_STORAGE[Supabase Storage]
    end
    
    subgraph "デスクトップアプリ"
        DESKTOP_UI[Electron + React]
        DESKTOP_API[Express.js]
        SQLITE[SQLite DB]
        LOCAL_AUTH[Local Auth]
        LOCAL_FS[Local File System]
    end
    
    subgraph "共通要素"
        GEMINI[Gemini API]
    end
    
    WEB_UI --> WEB_API
    WEB_API --> SUPABASE
    WEB_API --> SUPABASE_AUTH
    WEB_API --> SUPABASE_STORAGE
    WEB_API --> GEMINI
    
    DESKTOP_UI --> DESKTOP_API
    DESKTOP_API --> SQLITE
    DESKTOP_API --> LOCAL_AUTH
    DESKTOP_API --> LOCAL_FS
    DESKTOP_API --> GEMINI
```

## 技術スタック比較

| 項目 | Webアプリ | デスクトップアプリ |
|------|-----------|-------------------|
| **フロントエンド** | Next.js 15 + React 19 | Electron + React 18 |
| **バックエンド** | Next.js API Routes | Express.js + Node.js |
| **データベース** | Supabase (PostgreSQL) | SQLite3 |
| **認証** | Supabase Auth | JWT + bcrypt |
| **ファイル保存** | Supabase Storage | ローカルファイルシステム |
| **AI連携** | Gemini API | Gemini API |
| **状態管理** | React State | Zustand/Redux |
| **ルーティング** | Next.js Router | React Router |
| **スタイリング** | Tailwind CSS | Tailwind CSS |
| **型安全性** | TypeScript | TypeScript |
| **ビルド** | Next.js Build | Vite + Electron Builder |
| **配布** | Vercel | インストーラー |

## ディレクトリ構造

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

## 実装フェーズ

```mermaid
gantt
    title デスクトップアプリ開発スケジュール
    dateFormat  YYYY-MM-DD
    section Phase 1: 基盤構築
    環境構築           :2025-01-08, 3d
    データベース設計    :2025-01-11, 2d
    認証システム      :2025-01-13, 2d
    ファイル管理      :2025-01-15, 2d
    
    section Phase 2: コア機能
    検査記録管理      :2025-01-17, 5d
    OCR処理機能       :2025-01-22, 3d
    マスターデータ    :2025-01-25, 2d
    AI判定機能        :2025-01-27, 3d
    
    section Phase 3: UI/UX
    デスクトップUI    :2025-01-30, 3d
    キーボード操作    :2025-02-02, 2d
    ドラッグ&ドロップ :2025-02-04, 2d
    オフライン対応    :2025-02-06, 2d
    
    section Phase 4: 高度機能
    データエクスポート :2025-02-08, 2d
    バックアップ機能   :2025-02-10, 2d
    マルチユーザー    :2025-02-12, 3d
    テスト・配布      :2025-02-15, 3d
```

## セキュリティ構成

```mermaid
graph TB
    subgraph "セキュリティ層"
        subgraph "認証・認可"
            JWT[JWT Token]
            BCRYPT[bcrypt Password Hash]
            ROLE[Role-based Access Control]
        end
        
        subgraph "データ保護"
            ENCRYPT[Data Encryption]
            BACKUP[Secure Backup]
            AUDIT[Audit Logging]
        end
        
        subgraph "ファイル保護"
            PERM[File Permissions]
            SCAN[Virus Scanning]
            QUARANTINE[Quarantine Zone]
        end
    end
    
    subgraph "外部連携"
        GEMINI_SEC[Gemini API Security]
        CLOUD_SEC[Cloud Storage Security]
    end
    
    JWT --> ROLE
    BCRYPT --> JWT
    ENCRYPT --> BACKUP
    AUDIT --> ENCRYPT
    PERM --> SCAN
    SCAN --> QUARANTINE
    GEMINI_SEC --> ENCRYPT
    CLOUD_SEC --> BACKUP
```

この構成により、現在のWebアプリケーションの機能を維持しながら、デスクトップアプリとしての利点を最大限活用できるシステムを構築できます。



