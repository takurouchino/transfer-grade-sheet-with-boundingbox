# デスクトップアプリ認証システム（簡易版）

## JWT のみの認証フロー

### 1. 認証フロー

```mermaid
sequenceDiagram
    participant U as User
    participant UI as React UI
    participant API as Express API
    participant DB as SQLite
    
    U->>UI: メールアドレス・パスワード入力
    UI->>API: POST /auth/login
    API->>DB: ユーザー検索
    DB-->>API: ユーザー情報
    API->>API: パスワード検証
    API->>API: JWT生成
    API-->>UI: JWT返却
    UI->>UI: JWT保存（localStorage）
    UI-->>U: ログイン完了
```

### 2. 実装例

#### ユーザーモデル（bcrypt なし）

```typescript
// src/database/models/User.ts
export interface User {
  id: number
  email: string
  password: string  // 平文保存（簡易版）
  role: 'admin' | 'inspector' | 'operator' | 'viewer'
  createdAt: Date
}

// データベーススキーマ
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,  -- 平文保存
  role TEXT NOT NULL DEFAULT 'viewer',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### 認証API

```typescript
// src/api/auth.ts
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'

export class AuthService {
  // ログイン
  async login(email: string, password: string) {
    const user = await this.findUserByEmail(email)
    
    if (!user) {
      throw new Error('ユーザーが見つかりません')
    }
    
    // 平文パスワード比較
    if (user.password !== password) {
      throw new Error('パスワードが正しくありません')
    }
    
    // JWT生成
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email, 
        role: user.role 
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    )
    
    return { token, user: { id: user.id, email: user.email, role: user.role } }
  }
  
  // ユーザー検索
  private async findUserByEmail(email: string) {
    // SQLite クエリ
    const user = await db.get(
      'SELECT * FROM users WHERE email = ?',
      [email]
    )
    return user
  }
  
  // JWT検証
  verifyToken(token: string) {
    try {
      return jwt.verify(token, JWT_SECRET)
    } catch (error) {
      throw new Error('無効なトークンです')
    }
  }
}
```

#### Express.js ルート

```typescript
// src/api/routes/auth.ts
import express from 'express'
import { AuthService } from '../services/AuthService'

const router = express.Router()
const authService = new AuthService()

// ログイン
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    const result = await authService.login(email, password)
    
    res.json({
      success: true,
      token: result.token,
      user: result.user
    })
  } catch (error) {
    res.status(401).json({
      success: false,
      message: error.message
    })
  }
})

// トークン検証
router.get('/verify', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')
    if (!token) {
      throw new Error('トークンが提供されていません')
    }
    
    const decoded = authService.verifyToken(token)
    res.json({ success: true, user: decoded })
  } catch (error) {
    res.status(401).json({
      success: false,
      message: error.message
    })
  }
})

export default router
```

#### フロントエンド認証

```typescript
// src/renderer/services/auth.ts
class AuthService {
  private token: string | null = null
  
  // ログイン
  async login(email: string, password: string) {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    
    const data = await response.json()
    
    if (data.success) {
      this.token = data.token
      localStorage.setItem('token', data.token)
      return data.user
    } else {
      throw new Error(data.message)
    }
  }
  
  // ログアウト
  logout() {
    this.token = null
    localStorage.removeItem('token')
  }
  
  // トークン取得
  getToken() {
    return this.token || localStorage.getItem('token')
  }
  
  // 認証状態確認
  async verifyAuth() {
    const token = this.getToken()
    if (!token) return false
    
    try {
      const response = await fetch('/api/auth/verify', {
        headers: { Authorization: `Bearer ${token}` }
      })
      return response.ok
    } catch {
      return false
    }
  }
}

export const authService = new AuthService()
```

### 3. セキュリティ考慮事項

#### 簡易版の制限事項

1. **パスワードが平文保存**
   - データベースが漏洩した場合のリスク
   - ローカル環境では許容範囲

2. **パスワードリセット機能なし**
   - 管理者による手動リセットが必要
   - 初期設定時の注意が必要

3. **セッション管理が簡易**
   - JWT の有効期限のみで管理
   - 強制ログアウト機能なし

#### 推奨する改善点

```typescript
// より安全な実装（オプション）
export class SecureAuthService extends AuthService {
  // パスワードハッシュ化（bcrypt使用）
  async login(email: string, password: string) {
    const user = await this.findUserByEmail(email)
    
    if (!user) {
      throw new Error('ユーザーが見つかりません')
    }
    
    // bcrypt でハッシュ比較
    const isValid = await bcrypt.compare(password, user.password)
    if (!isValid) {
      throw new Error('パスワードが正しくありません')
    }
    
    // JWT生成
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    )
    
    return { token, user: { id: user.id, email: user.email, role: user.role } }
  }
}
```

## 推奨実装方針

### Phase 1: 簡易認証（JWT のみ）
- 平文パスワード保存
- 基本的なログイン/ログアウト
- ローカル環境での使用

### Phase 2: セキュリティ強化（オプション）
- bcrypt によるパスワードハッシュ化
- パスワードリセット機能
- セッション管理の強化

### 技術スタック（修正版）

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "jsonwebtoken": "^9.0.2",
    "sqlite3": "^5.1.6",
    "react": "^18.2.0",
    "react-router-dom": "^6.20.1",
    "zustand": "^4.4.7"
  },
  "devDependencies": {
    "electron": "^28.0.0",
    "typescript": "^5.2.2"
  }
}
```

この簡易版認証システムにより、JWT のみで認証機能を実現できます。セキュリティ要件に応じて、後から bcrypt などの追加機能を実装することも可能です。



