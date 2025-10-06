# 正しいビジネスロジックフロー

**作成日**: 2025年10月5日  
**重要**: 設計の修正点

---

## 🎯 正しいフロー

### オブジェクト指向的な設計

```
┌─────────────────────────┐
│ AcceptanceStandard      │ ← マスタオブジェクト
│ (NM-810FC)              │
├─────────────────────────┤
│ - product_grade         │
│ - measurement_locations │ ← 測定箇所（10個）
│ - appearance_items      │ ← 外観項目（4個）
└───────────┬─────────────┘
            │ has many
            ↓
┌─────────────────────────┐
│ InspectionRecord        │ ← 検査記録オブジェクト
│ (Record #001)           │
├─────────────────────────┤
│ - acceptance_standard   │ ← マスタへの参照
│ - files[]               │ ← アップロードファイル
│ - dimension_results[]   │ ← 寸法測定結果
│ - appearance_results[]  │ ← 外観検査結果
└─────────────────────────┘
```

---

## 📋 ユーザー操作フロー

### Step 1: マスタ選択（先に実施）
```
ユーザー操作:
1. 「新規検査記録」ボタンをクリック
2. マスタ選択画面が表示
3. ドロップダウンからマスタを選択
   例: 「NM-810FC」を選択
4. 「検査記録を開始」ボタンをクリック
   ↓
システム処理:
- InspectionRecordオブジェクト作成
- product_grade = "NM-810FC" を設定
- マスタと紐付け完了
```

**データベース状態:**
```sql
INSERT INTO acceptance_inspection_records (
  product_grade,  -- "NM-810FC" （既に設定済み）
  status
) VALUES (
  'NM-810FC',
  'draft'
);
```

---

### Step 2: ファイルアップロード
```
ユーザー操作:
1. 検査記録詳細画面が表示される
2. OCR操作パネル（上部40%）でファイルをアップロード
3. 「検査成績表」をドラッグ&ドロップ
   ↓
システム処理:
- ファイルをSupabase Storageに保存
- uploaded_filesテーブルに記録
- related_record_id に検査記録IDを設定
```

---

### Step 3: OCR処理（マスタに基づいて実行）
```
ユーザー操作:
1. 「OCR処理開始」ボタンをクリック
   ↓
システム処理:
a. 検査記録IDから紐付いているマスタを取得
   record_id → acceptance_inspection_records.product_grade → acceptance_standards
   
b. マスタから測定箇所と外観検査項目を取得
   NM-810FC → measurement_locations (10箇所) + appearance_items (4項目)
   
c. 動的プロンプト生成
   測定箇所10箇所分のプロンプトを生成
   
d. Gemini APIでOCR実行
   ↓
e. 結果を解析
   {
     "containers": [
       {
         "container_no": "252296",
         "measurements": { "A": 12.87, "B": 1000.0, ... } ← 10箇所分
       }
     ]
   }
   
f. 新テーブルに保存
   dimension_measurement_results: 10レコード × 容器数
   appearance_inspection_results: 4レコード × 容器数
```

---

### Step 4: 結果確認・修正
```
ユーザー操作:
1. 下部60%のタブで結果を確認
   - 基本情報タブ: 照合結果確認
   - 寸法測定タブ: 測定値確認（色分け表示）
   - 外観検査タブ: 検査結果確認
   
2. 必要に応じて手動修正
   - セルをダブルクリックで編集
   - ドロップダウンで選択
   
3. FB入力
   - 修正理由を記録
```

---

## 🔑 重要なポイント

### ポイント1: マスタ選択が先
```
❌ 誤ったフロー:
ファイルアップロード → OCRでグレード抽出 → マスタ検索

✅ 正しいフロー:
マスタ選択 → 検査記録作成 → ファイルアップロード → OCR実行
```

### ポイント2: 検査記録とマスタの紐付け
```typescript
// 検査記録作成時に既にマスタと紐付いている
const inspectionRecord = {
  id: "record-123",
  product_grade: "NM-810FC",  // ← 既に設定済み
  status: "draft"
};

// OCR時は検査記録IDからマスタを参照
const master = await getMasterFromRecord(record_id);
const prompt = generateDynamicPrompt(master);
```

### ポイント3: グレード不一致の扱い
```
選択したマスタ: NM-810FC
OCRで抽出されたグレード: NM-820FC  ← 不一致！

対応:
- 警告メッセージを表示
- ユーザーに確認を求める
- マスタの再選択を促す
```

---

## 💻 実装への反映

### 検査記録作成API の修正が必要

```typescript
// POST /api/inspection-records
{
  "product_grade": "NM-810FC",  // ← ユーザーが選択したマスタ
  "status": "draft"
}

// レスポンス
{
  "record_id": "xxx",
  "product_grade": "NM-810FC",
  "master_data": {
    "measurement_locations": [...],  // ← UIで表示するため
    "appearance_items": [...]
  }
}
```

### OCR API の修正済み

```typescript
// POST /api/ocr/extract-v2
{
  "file_ids": ["file-123"],
  "record_id": "record-xxx"  // ← 検査記録IDのみ必要
}

// 内部処理:
// 1. record_id → product_grade を取得
// 2. product_grade → マスタデータ取得
// 3. マスタに基づいてOCR実行
```

---

## 📊 修正内容のまとめ

| 項目 | 変更前（誤解） | 変更後（正しい） |
|------|---------------|-----------------|
| マスタ選択 | OCR後に自動検索 | **検査記録作成時にユーザーが選択** |
| 検査記録作成 | ファイル後 | **マスタ選択直後** |
| product_grade | OCR抽出値 | **ユーザー選択値** |
| OCR実行タイミング | 任意 | **検査記録作成後** |
| プロンプト生成元 | グレード指定 | **検査記録ID経由でマスタ参照** |

---

**修正完了**: OCRロジックを正しいビジネスフローに修正しました。
