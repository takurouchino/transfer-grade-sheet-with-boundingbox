# 現在のビジネスロジック仕様書

**作成日**: 2025年10月5日  
**バージョン**: 2.0  
**ステータス**: 実装完了（骨格）

---

## 目次

1. [システム全体のフロー](#1-システム全体のフロー)
2. [マスタデータ管理ロジック](#2-マスタデータ管理ロジック)
3. [検査記録作成ロジック](#3-検査記録作成ロジック)
4. [OCR処理ロジック](#4-ocr処理ロジック)
5. [照合・判定ロジック](#5-照合判定ロジック)
6. [データ修正ロジック](#6-データ修正ロジック)
7. [承認ワークフローロジック](#7-承認ワークフローロジック)

---

## 1. システム全体のフロー

### 1.1 全体像

```
┌─────────────┐
│   Admin     │ 管理者がマスタデータを事前登録
└──────┬──────┘
       ↓
┌──────────────────────────────────────────────┐
│ マスタデータ管理                              │
│ - 製品グレード登録 (NM-810FC)                 │
│ - 測定箇所設定 (A～J: 10箇所)                 │
│ - 外観検査項目設定 (キズ、変形、塗装、汚れ)   │
└──────┬───────────────────────────────────────┘
       ↓
┌──────────────────────────────────────────────┐
│ Inspector/Operator                           │
│ 検査担当者が検査記録を作成                    │
└──────┬───────────────────────────────────────┘
       ↓
┌──────────────────────────────────────────────┐
│ Step 1: マスタ選択                            │
│ ドロップダウンから製品グレードを選択          │
│ → 「NM-810FC」を選択                         │
└──────┬───────────────────────────────────────┘
       ↓
┌──────────────────────────────────────────────┐
│ Step 2: 検査記録作成                          │
│ システムが検査記録オブジェクトを作成          │
│ → InspectionRecord(id, product_grade)        │
└──────┬───────────────────────────────────────┘
       ↓
┌──────────────────────────────────────────────┐
│ Step 3: ファイルアップロード                  │
│ 検査成績表・ミルシート・材料検査表            │
└──────┬───────────────────────────────────────┘
       ↓
┌──────────────────────────────────────────────┐
│ Step 4: OCR処理                               │
│ マスタデータに基づいて動的プロンプト生成      │
│ → 測定箇所10箇所分の抽出                      │
│ → 外観検査4項目分の抽出                       │
└──────┬───────────────────────────────────────┘
       ↓
┌──────────────────────────────────────────────┐
│ Step 5: 照合・判定                            │
│ OCR結果とマスタデータを自動照合               │
│ → 色分け表示（緑=合格、赤=不合格）            │
└──────┬───────────────────────────────────────┘
       ↓
┌──────────────────────────────────────────────┐
│ Step 6: 手動修正（必要に応じて）              │
│ ユーザーが不一致項目を修正                    │
│ → FB（フィードバック）入力                    │
└──────┬───────────────────────────────────────┘
       ↓
┌──────────────────────────────────────────────┐
│ Step 7: 承認                                  │
│ 検査責任者が最終確認して承認                  │
└──────────────────────────────────────────────┘
```

---

## 2. マスタデータ管理ロジック

### 2.1 マスタデータの構造（オブジェクト指向）

```typescript
class AcceptanceStandard {
  id: UUID;
  product_grade: string;  // "NM-810FC"
  
  // 関連オブジェクト
  measurement_locations: MeasurementLocation[];  // has many
  appearance_items: AppearanceItem[];            // has many
  
  // 図面情報
  standard_dimension_drawing: string;
  standard_assembly_drawing: string;
  
  // 材質情報
  shell_standard_material: string;
  shell_flange_standard_material: string;
  cover_ring_standard_material: string;
}

class MeasurementLocation {
  id: UUID;
  acceptance_standard_id: UUID;  // belongs to AcceptanceStandard
  code: string;         // "A", "B", "C", ...
  name: string;         // "外径", "内径", ...
  method: string;       // "外径測定器", "ノギス", ...
  range: { min: number; max: number };      // 基準範囲
  tolerance: { plus: number; minus: number }; // 公差
  frequency: string;    // "全数", "抜取"
  display_order: number; // 表示順序
}

class AppearanceItem {
  id: UUID;
  acceptance_standard_id: UUID;  // belongs to AcceptanceStandard
  code: string;         // "A1", "A2", ...
  name: string;         // "キズ", "変形", ...
  criteria: string;     // "目視で確認可能なキズがないこと"
  display_order: number;
}
```

### 2.2 マスタ登録のロジック

**パターンA: UI から個別登録**
```
1. 管理者が「新規マスタ作成」をクリック
2. 基本情報入力
   - product_grade: "NM-810FC"
   - dimension_drawing: "DWG-810FC-001"
   - assembly_drawing: "ASM-810FC-001"
3. 測定箇所を追加（繰り返し）
   - 「測定箇所を追加」ボタン
   - コード: A、名称: 外径、範囲: 12.75～13.00
   - コード: B、名称: 内径、範囲: 999.0～1001.0
   - ... (必要な数だけ)
4. 外観検査項目を追加（繰り返し）
   - 「外観検査項目を追加」ボタン
   - コード: A1、名称: キズ
   - コード: A2、名称: 変形
   - ... (必要な数だけ)
5. 「保存」ボタン
   ↓
データベース:
  INSERT INTO acceptance_standards (...)
  INSERT INTO measurement_locations (...)  -- 複数レコード
  INSERT INTO appearance_inspection_items (...)  -- 複数レコード
```

**パターンB: CSV一括登録**
```
1. 管理者が「CSVインポート」をクリック
2. CSVファイルを選択
3. プレビュー確認
4. バリデーション結果確認
5. 「インポート実行」ボタン
   ↓
システム処理:
  - CSV解析
  - 各行を AcceptanceStandard + MeasurementLocations + AppearanceItems に変換
  - バッチINSERT
```

### 2.3 マスタ編集のロジック

**測定箇所の追加:**
```
ユーザー操作:
1. マスタ編集画面で「測定箇所を追加」
2. 次のコードを自動採番（K）
3. 名称・測定方法・範囲・公差を入力
4. 保存
   ↓
システム処理:
  INSERT INTO measurement_locations (
    acceptance_standard_id,
    code = 'K',
    name = '高さ',
    display_order = 11  -- 最後に追加
  )
  
結果:
  OCR処理時に自動的に測定Kが抽出対象になる
```

**測定箇所の並び替え:**
```
ユーザー操作:
1. 測定Cをドラッグ
2. 測定Aの上にドロップ
   ↓
システム処理:
  display_order を再計算
  A: 1 → 2
  B: 2 → 3
  C: 3 → 1  ← 移動
  
結果:
  表示順序が変わる（C, A, B, ...）
```

---

## 3. 検査記録作成ロジック

### 3.1 検査記録の構造

```typescript
class InspectionRecord {
  id: UUID;
  product_grade: string;  // マスタへの参照（外部キーではないが論理的な関連）
  
  // 基本情報（OCRで抽出される）
  container_no_start: string;
  container_no_end: string;
  quantity: number;
  dimension_drawing: string;
  assembly_drawing: string;
  
  // 検査結果（OCRで抽出される）
  ndt_result: string;
  appearance_result: string;
  color_tone_result: string;
  
  // 集計情報（自動計算される）
  total_containers: number;
  passed_containers: number;
  failed_containers: number;
  overall_pass_fail: boolean;
  
  // ワークフロー
  status: 'draft' | 'in_progress' | 'completed' | 'archived';
  approval_status: 'pending' | 'approved' | 'rejected';
  
  // 関連データ
  dimension_results: DimensionResult[];  // has many
  appearance_results: AppearanceResult[];  // has many
  uploaded_files: UploadedFile[];  // has many
}
```

### 3.2 作成フロー

**Step 1: マスタ選択**
```typescript
// UIコンポーネント: NewInspectionWizardV2

// ユーザー操作
ドロップダウンから「NM-810FC」を選択

// システム内部処理
const { data: master } = await supabase
  .from('acceptance_standards')
  .select(`
    *,
    measurement_locations(*),
    appearance_inspection_items(*)
  `)
  .eq('product_grade', 'NM-810FC')
  .single();

// UIに表示
表示: 測定箇所10箇所、外観検査4項目
```

**Step 2: 検査記録作成**
```typescript
// API: POST /api/inspection-records

// リクエスト
{
  "product_grade": "NM-810FC",  // ← ユーザーが選択
  "inspector_name": "検査太郎",
  "inspection_date": "2025-10-05"
}

// 処理
const record = await supabase
  .from('acceptance_inspection_records')
  .insert({
    product_grade: "NM-810FC",  // マスタと紐付け
    status: 'draft',
    ocr_status: 'pending'
  })
  .select()
  .single();

// レスポンス
{
  "record": {
    "id": "record-123",
    "product_grade": "NM-810FC",
    ...
  },
  "master_data": {
    "measurement_locations": [10箇所],
    "appearance_items": [4項目]
  }
}
```

**Step 3: 画面遷移**
```
新規作成画面
  ↓ router.push(`/inspection-records/${record.id}`)
検査記録詳細画面
  - 上部40%: OCR操作パネル
  - 下部60%: データ表示（タブ切り替え）
```

---

## 4. OCR処理ロジック

### 4.1 OCR処理の全体フロー

```
┌─────────────────────────────────────┐
│ 検査記録詳細画面                     │
│ record_id: "record-123"             │
│ product_grade: "NM-810FC" (設定済み) │
└──────┬──────────────────────────────┘
       ↓
┌─────────────────────────────────────┐
│ ファイルアップロード                 │
├─────────────────────────────────────┤
│ 1. ドラッグ&ドロップで               │
│    検査成績表.pdf をアップロード     │
│    ↓                                 │
│ 2. Supabase Storageに保存           │
│    storage_path: "xxx/file.pdf"     │
│    ↓                                 │
│ 3. uploaded_files テーブルに記録    │
│    {                                 │
│      id: "file-456",                │
│      filename: "検査成績表.pdf",     │
│      related_record_id: "record-123"│
│    }                                 │
└──────┬──────────────────────────────┘
       ↓
┌─────────────────────────────────────┐
│ OCR処理開始                          │
├─────────────────────────────────────┤
│ ボタンクリック: 「OCR処理開始」      │
│    ↓                                 │
│ API呼び出し:                         │
│ POST /api/ocr/extract-v2             │
│ {                                    │
│   "file_ids": ["file-456"],         │
│   "record_id": "record-123"         │
│ }                                    │
└──────┬──────────────────────────────┘
       ↓
┌─────────────────────────────────────┐
│ マスタデータ取得                     │
├─────────────────────────────────────┤
│ record-123 → product_grade取得      │
│   → "NM-810FC"                      │
│      ↓                              │
│ acceptance_standards テーブル検索    │
│   WHERE product_grade = 'NM-810FC'  │
│      ↓                              │
│ 関連データ取得:                      │
│ - measurement_locations (10箇所)    │
│   [A:外径, B:内径, C:高さC, ...]   │
│ - appearance_items (4項目)          │
│   [A1:キズ, A2:変形, A3:塗装, ...]  │
└──────┬──────────────────────────────┘
       ↓
┌─────────────────────────────────────┐
│ 動的プロンプト生成                   │
├─────────────────────────────────────┤
│ generateInspectionReportPrompt({    │
│   measurementLocations: [           │
│     { code: "A", name: "外径",      │
│       range: {min:12.75, max:13.00} │
│     },                               │
│     { code: "B", name: "内径", ...},│
│     ... (10箇所分)                  │
│   ],                                 │
│   appearanceItems: [                │
│     { code: "A1", name: "キズ" },   │
│     ... (4項目分)                   │
│   ]                                  │
│ })                                   │
│    ↓                                 │
│ プロンプト内容:                      │
│ "以下の項目を抽出してください:      │
│  測定箇所（10箇所）:                 │
│  - A: 外径 [外径測定器]             │
│    基準範囲: 12.75～13.00mm         │
│  - B: 内径 [ノギス]                 │
│    基準範囲: 999.0～1001.0mm        │
│  ... (10箇所分の詳細)               │
│                                      │
│  外観検査項目（4項目）:              │
│  - A1: キズ                          │
│  - A2: 変形                          │
│  ... (4項目分)                      │
│ "                                    │
└──────┬──────────────────────────────┘
       ↓
┌─────────────────────────────────────┐
│ Gemini API呼び出し                   │
├─────────────────────────────────────┤
│ model.generateContent([             │
│   prompt,  // 上記の動的プロンプト   │
│   imagePart  // 検査成績表の画像    │
│ ])                                   │
│    ↓                                 │
│ Gemini APIが画像を解析               │
│    ↓                                 │
│ JSON形式で結果を返す                 │
└──────┬──────────────────────────────┘
       ↓
┌─────────────────────────────────────┐
│ OCR結果の解析                        │
├─────────────────────────────────────┤
│ {                                    │
│   "product_grade": "NM-810FC",      │
│   "container_no_start": "252296",   │
│   "container_no_end": "252297",     │
│   "quantity": 2,                     │
│   "containers": [                    │
│     {                                │
│       "container_no": "252296",     │
│       "measurements": {              │
│         "A": 12.87,  ← 10箇所分    │
│         "B": 1000.0,                │
│         "C": 238.74,                │
│         ...                          │
│       },                             │
│       "appearance": {                │
│         "A1": "合格",  ← 4項目分   │
│         "A2": "合格",               │
│         "A3": "合格",               │
│         "A4": "合格"                │
│       }                              │
│     },                               │
│     {                                │
│       "container_no": "252297",     │
│       "measurements": {...},        │
│       "appearance": {...}            │
│     }                                │
│   ],                                 │
│   "confidence": {                    │
│     "measurements": 0.95,           │
│     "appearance": 0.93              │
│   }                                  │
│ }                                    │
└──────┬──────────────────────────────┘
       ↓
┌─────────────────────────────────────┐
│ データベースに保存                   │
├─────────────────────────────────────┤
│ 1. 基本情報を更新                    │
│    UPDATE acceptance_inspection_records│
│    SET                               │
│      container_no_start = "252296", │
│      container_no_end = "252297",   │
│      quantity = 2,                   │
│      ocr_status = 'completed'       │
│    WHERE id = 'record-123'          │
│                                      │
│ 2. 寸法測定結果を保存                │
│    INSERT INTO dimension_measurement_results│
│    容器252296 × 測定箇所10 = 10レコード│
│    容器252297 × 測定箇所10 = 10レコード│
│    合計: 20レコード                  │
│                                      │
│    例:                               │
│    {                                 │
│      inspection_record_id: "record-123",│
│      container_no: "252296",        │
│      measurement_location_id: "loc-A-id",│
│      measured_value: 12.87,         │
│      is_within_tolerance: true,     │
│      ocr_confidence: 0.95           │
│    }                                 │
│                                      │
│ 3. 外観検査結果を保存                │
│    INSERT INTO appearance_inspection_results│
│    容器252296 × 外観項目4 = 4レコード│
│    容器252297 × 外観項目4 = 4レコード│
│    合計: 8レコード                   │
└─────────────────────────────────────┘
```

---

## 5. 照合・判定ロジック

### 5.1 グレード照合

```typescript
ロジック:
  OCR抽出グレード === マスタグレード

実装:
  const match = ocrData.product_grade === masterData.product_grade;

表示:
  一致   → 通常表示
  不一致 → 赤色背景 + 赤色テキスト + × アイコン
```

**例:**
```
マスタ: NM-810FC
OCR:   NM-810FC  → ✓ 一致（通常表示）

マスタ: NM-810FC
OCR:   NM-820FC  → × 不一致（赤色表示）
```

### 5.2 寸法測定値の公差判定

```typescript
ロジック:
  基準値 = (range.min + range.max) / 2
  上限   = 基準値 + tolerance.plus
  下限   = 基準値 + tolerance.minus
  
  判定:
    下限 ≤ 測定値 ≤ 上限  → 合格
    それ以外             → 不合格

実装:
  const baseValue = (range.min + range.max) / 2;
  const upperLimit = baseValue + tolerance.plus;
  const lowerLimit = baseValue + tolerance.minus;
  
  const isWithinTolerance = 
    measuredValue >= lowerLimit && measuredValue <= upperLimit;

表示:
  合格 → 緑色背景（#D1FAE5）+ 緑色テキスト（#059669）
  不合格 → 赤色背景（#FEE2E2）+ 赤色テキスト（#DC2626）
```

**例:**
```
測定箇所A（外径）:
  range: { min: 12.75, max: 13.00 }
  tolerance: { plus: 0.0, minus: -0.25 }
  
  計算:
    基準値 = (12.75 + 13.00) / 2 = 12.875
    上限   = 12.875 + 0.0 = 12.875  ← 実質 max
    下限   = 12.875 + (-0.25) = 12.625  ← 実質 min
    
  許容範囲: 12.625 ≤ 測定値 ≤ 12.875
  
  判定例:
    12.87mm → ✓ 合格（緑色）
    12.60mm → × 不合格（赤色）
    13.10mm → × 不合格（赤色）
```

### 5.3 外観検査の判定

```typescript
ロジック:
  result === "合格" または result === "○"  → 合格
  result === "不合格" または result === "×"  → 不合格
  result === "未検査" または null         → 未検査

実装:
  const isPass = result === '合格' || result === '○';

表示:
  合格   → 緑色背景 + 緑色テキスト
  不合格 → 赤色背景 + 赤色テキスト
  未検査 → グレー背景 + グレーテキスト
```

### 5.4 容器ごとの総合判定

**寸法測定の総合判定:**
```typescript
ロジック:
  すべての測定箇所が合格 → ○（合格）
  1つでも不合格がある  → ×（不合格）

実装:
  const allPass = dimensionResults
    .filter(r => r.container_no === '252296')
    .every(r => r.is_within_tolerance === true);

表示:
  ○ → CheckCircleアイコン（緑色）
  × → XCircleアイコン（赤色）
```

**外観検査の総合判定:**
```typescript
ロジック:
  すべて合格      → ○（合格）
  1つでも不合格   → ×（不合格）
  未検査が含まれる → △（一部未検査）

実装:
  const judgment = 
    appearanceResults.every(r => r.is_pass === true) ? 'pass' :
    appearanceResults.some(r => r.is_pass === false) ? 'fail' : 'partial';

表示:
  pass    → CheckCircle（緑色）
  fail    → XCircle（赤色）
  partial → AlertTriangle（黄色）
```

---

## 6. データ修正ロジック

### 6.1 手動修正フロー

**寸法測定値の修正:**
```
ユーザー操作:
1. 寸法測定結果タブを開く
2. セルをダブルクリック（例: 容器252296の測定A）
3. 12.87 → 12.90 に変更
4. Enterキーまたは保存ボタン
   ↓
システム処理:
a. API呼び出し
   PATCH /api/dimension-results/{result_id}
   {
     "measured_value": 12.90
   }

b. 公差チェック再実行
   range: { min: 12.75, max: 13.00 }
   tolerance: { plus: 0.0, minus: -0.25 }
   → 12.90mm は範囲外（12.875以上）
   → is_within_tolerance = false

c. データベース更新
   UPDATE dimension_measurement_results
   SET 
     measured_value = 12.90,
     is_within_tolerance = false,  ← 再判定結果
     manually_corrected = true     ← 手動修正フラグ
   WHERE id = {result_id}

d. UIを更新
   セルが赤色に変わる
   ✏️ アイコンが表示される
```

**外観検査結果の修正:**
```
ユーザー操作:
1. 外観検査結果タブを開く
2. セルをクリック（ドロップダウン表示）
3. 「合格」→「不合格」に変更
   ↓
システム処理:
a. API呼び出し
   PATCH /api/appearance-results/{result_id}
   {
     "result": "不合格"
   }

b. 合否判定
   is_pass = (result === '合格' || result === '○')
   → false

c. データベース更新
   UPDATE appearance_inspection_results
   SET 
     result = '不合格',
     is_pass = false,
     manually_corrected = true
   WHERE id = {result_id}

d. UIを更新
   セルが赤色に変わる
   容器の総合判定が × に変わる
```

### 6.2 フィードバック（FB）ロジック

```
ユーザー操作:
1. FB列のアイコン（💬）をクリック
2. モーダルが開く
3. 情報を入力:
   - 修正理由: 「OCR誤認識」を選択
   - 修正内容: 「0を2と誤認識」
   - 詳細説明: 「印字が薄かった」
   - 改善提案: 「コントラスト調整を強化」
4. 「保存」ボタン
   ↓
システム処理:
a. FBデータを構造化
   {
     "field_name": "dimension_a",
     "container_no": "252296",
     "original_value": 13.20,
     "corrected_value": 12.87,
     "feedback": {
       "reason": "ocr_misrecognition",
       "description": "0を2と誤認識",
       "detail": "帳票の印字が薄かった",
       "suggestion": "コントラスト調整を強化",
       "created_by": "user-123",
       "created_at": "2025-10-05T10:35:00Z"
     }
   }

b. データベースに保存
   UPDATE dimension_measurement_results
   SET 
     feedback_log = {上記のJSON}
   WHERE id = {result_id}

c. 検査記録のFBサマリーを更新
   UPDATE acceptance_inspection_records
   SET 
     feedback_summary = {
       "total_feedback_count": 1,
       "by_reason": {
         "ocr_misrecognition": 1
       }
     }
   WHERE id = 'record-123'

d. UIを更新
   FB列にバッジ（1）を表示
```

---

## 7. 承認ワークフローロジック

### 7.1 ステータス遷移

```
draft → in_progress → completed → pending → approved
                                         ↘ rejected
```

**詳細:**
```typescript
status: 'draft' | 'in_progress' | 'completed' | 'archived'
  draft        : 作成直後
  in_progress  : OCR処理中・編集中
  completed    : データ入力完了
  archived     : アーカイブ済み

approval_status: 'pending' | 'approved' | 'rejected'
  pending      : 承認待ち
  approved     : 承認済み（確定）
  rejected     : 差し戻し（要修正）
```

### 7.2 承認フロー

**承認:**
```
ユーザー操作:
1. 検査記録詳細画面で「承認」ボタンをクリック
   ↓
システム処理:
a. 権限チェック
   role IN ('admin', 'inspector')  ← 検査員以上

b. データベース更新
   UPDATE acceptance_inspection_records
   SET 
     approval_status = 'approved',
     approved_by = {user_id},
     approved_at = NOW()
   WHERE id = 'record-123'

c. 監査ログ記録
   INSERT INTO audit_logs (
     user_id,
     action = 'APPROVE',
     table_name = 'acceptance_inspection_records',
     record_id = 'record-123'
   )

d. UIを更新
   ステータスバッジ: 「承認済み」（緑色）
   編集不可に変更
```

**差し戻し:**
```
ユーザー操作:
1. 「差し戻し」ボタンをクリック
2. 差し戻し理由を入力
   ↓
システム処理:
a. データベース更新
   UPDATE acceptance_inspection_records
   SET 
     approval_status = 'rejected',
     rejection_reason = '測定値に疑義あり'
   WHERE id = 'record-123'

b. UIを更新
   ステータスバッジ: 「差し戻し」（赤色）
   編集可能に戻る
```

---

## 8. データの流れ（具体例）

### 8.1 NM-810FC の検査記録作成例

**前提条件:**
```
マスタデータ（既に登録済み）:
- product_grade: NM-810FC
- measurement_locations: 10箇所（A～J）
- appearance_items: 4項目（キズ、変形、塗装、汚れ）
```

**Step 1: 検査記録作成**
```sql
INSERT INTO acceptance_inspection_records (
  id,
  product_grade,
  status,
  ocr_status
) VALUES (
  'rec-001',
  'NM-810FC',  -- ← ユーザーが選択
  'draft',
  'pending'
);
```

**Step 2: ファイルアップロード**
```sql
INSERT INTO uploaded_files (
  id,
  filename,
  storage_path,
  file_type,
  related_record_id
) VALUES (
  'file-001',
  '検査成績表_NM810FC_20251005.pdf',
  'inspections/2025/10/05/file-001.pdf',
  'inspection_report',
  'rec-001'  -- ← 検査記録と紐付け
);
```

**Step 3: OCR処理**
```
API呼び出し:
  POST /api/ocr/extract-v2
  { "file_ids": ["file-001"], "record_id": "rec-001" }

内部処理:
  1. rec-001 → product_grade取得 → "NM-810FC"
  2. NM-810FC のマスタデータ取得
     → measurement_locations: 10箇所
  3. 動的プロンプト生成（10箇所分）
  4. Gemini APIでOCR
  5. 結果を解析
  6. データベースに保存
```

**Step 4: 結果保存**
```sql
-- 基本情報更新
UPDATE acceptance_inspection_records
SET 
  container_no_start = '252296',
  container_no_end = '252297',
  quantity = 2,
  ocr_status = 'completed'
WHERE id = 'rec-001';

-- 寸法測定結果（20レコード）
INSERT INTO dimension_measurement_results 
(inspection_record_id, container_no, measurement_location_id, measured_value, is_within_tolerance)
VALUES
  ('rec-001', '252296', 'loc-A', 12.87, true),
  ('rec-001', '252296', 'loc-B', 1000.0, true),
  ... (10箇所 × 2容器 = 20レコード)

-- 外観検査結果（8レコード）
INSERT INTO appearance_inspection_results
(inspection_record_id, container_no, inspection_item_id, result, is_pass)
VALUES
  ('rec-001', '252296', 'item-A1', '合格', true),
  ('rec-001', '252296', 'item-A2', '合格', true),
  ... (4項目 × 2容器 = 8レコード)
```

---

## 9. 動的性の実現

### 9.1 測定箇所が増えた場合

**シナリオ:** NM-810FC の測定箇所を 10箇所 → 15箇所に変更

```
管理者操作:
1. マスタ編集画面を開く
2. 測定箇所を5個追加
   - K: 高さK
   - L: 幅L
   - M: 厚さM
   - N: 深さN
   - O: 角度O
3. 保存
   ↓
データベース:
  INSERT INTO measurement_locations (
    acceptance_standard_id,
    code, name, ...
  ) VALUES
  ('NM-810FC-id', 'K', '高さK', ...),
  ('NM-810FC-id', 'L', '幅L', ...),
  ...
```

**影響:**
```
次回のNM-810FCの検査記録では:
1. OCRプロンプトが自動的に15箇所対応
   測定箇所（15箇所）:
   - A: 外径
   - B: 内径
   ...
   - O: 角度O  ← 新しい測定箇所

2. UIのテーブルも自動的に15列表示
   | 容器No | 測定A | 測定B | ... | 測定O | 判定 |

3. データベースも自動的に対応
   dimension_measurement_results: 15箇所 × 容器数
```

### 9.2 新製品（NM-900FC）を追加した場合

```
管理者操作:
1. 「新規マスタ作成」
2. product_grade: NM-900FC
3. 測定箇所を3個だけ設定
   - A: 外径
   - B: 内径  
   - C: 高さ
4. 外観検査を2項目設定
   - A1: キズ
   - A2: 塗装
5. 保存
   ↓
結果:
  次回のNM-900FCの検査では:
  - OCRが3箇所の測定を抽出
  - UIが3列のテーブルを表示
  - データが3箇所分だけ保存される
```

---

## 10. エラーハンドリング

### 10.1 マスタが見つからない場合

```
シナリオ: OCRで抽出されたグレードがマスタに存在しない

ユーザーが NM-810FC を選択して検査記録作成
  ↓
OCRで NM-820FC が抽出された  ← 不一致！
  ↓
システム処理:
  1. 警告メッセージ表示
     「OCR抽出グレード（NM-820FC）が選択したマスタ（NM-810FC）と一致しません」
  
  2. 選択肢を提示
     a. OCR結果を信じてマスタを変更
     b. OCR誤認識として手動修正
     c. 処理を中断
```

### 10.2 測定箇所が不足している場合

```
シナリオ: OCRで検出された測定箇所がマスタにない

マスタ: 測定箇所10個（A～J）
OCR結果: 測定箇所11個（A～K）  ← Kが余分

システム処理:
  1. A～Jはデータベースに保存
  2. Kは警告ログに記録
     「測定箇所Kがマスタに存在しません」
  3. 管理者画面で通知
     「マスタに測定箇所Kを追加することを検討してください」
```

---

## 11. パフォーマンス最適化

### 11.1 データ取得の最適化

```typescript
// ✅ Good: 必要なデータを1回で取得
const { data } = await supabase
  .from('acceptance_inspection_records')
  .select(`
    *,
    dimension_results:dimension_measurement_results(
      *,
      measurement_location:measurement_locations(*)
    ),
    appearance_results:appearance_inspection_results(
      *,
      inspection_item:appearance_inspection_items(*)
    )
  `)
  .eq('id', recordId)
  .single();

// ❌ Bad: N+1クエリ
const record = await supabase.from('acceptance_inspection_records').select('*').eq('id', recordId).single();
for (const container of containers) {
  const results = await supabase.from('dimension_measurement_results').select('*').eq('container_no', container);  // N回実行
}
```

### 11.2 バッチ処理

```typescript
// ✅ Good: 一括upsert
await supabase
  .from('dimension_measurement_results')
  .upsert(allResults);  // 20レコードを1回で保存

// ❌ Bad: 個別INSERT
for (const result of allResults) {
  await supabase
    .from('dimension_measurement_results')
    .insert(result);  // 20回実行
}
```

---

## 12. セキュリティロジック

### 12.1 Row Level Security（RLS）

**user_profiles:**
```sql
-- 自分のプロファイルのみ閲覧可能
CREATE POLICY "Users can view own profile" ON user_profiles
FOR SELECT USING (auth.uid() = user_id);

-- 管理者は全プロファイル管理可能
CREATE POLICY "Admins can manage all" ON user_profiles
FOR ALL USING (
  EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);
```

**acceptance_inspection_records:**
```sql
-- 全ての認証ユーザーが閲覧可能
CREATE POLICY "Authenticated users can view" ON acceptance_inspection_records
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = auth.uid()
  )
);

-- 検査員以上が作成・更新可能
CREATE POLICY "Inspector can manage" ON acceptance_inspection_records
FOR ALL USING (
  EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'inspector', 'operator')
  )
);
```

### 12.2 API レベルの権限チェック

```typescript
// すべてのAPIで実装
export async function POST(request: NextRequest) {
  // 1. 認証チェック
  const { supabase, user, error } = await getSupabaseFromRequest(request);
  if (error || !user) {
    return NextResponse.json({ error: '認証されていません' }, { status: 401 });
  }

  // 2. 権限チェック（管理者のみの場合）
  const { data: profile } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('user_id', user.id)
    .single();

  if (!profile || profile.role !== 'admin') {
    return NextResponse.json({ error: '管理者権限が必要です' }, { status: 403 });
  }

  // 3. 処理実行
  ...
}
```

---

## 13. まとめ：キーとなるビジネスルール

| ルール | 内容 |
|--------|------|
| **マスタ優先** | すべての検査記録はマスタを先に選択 |
| **動的対応** | 測定箇所・外観項目の増減に自動対応 |
| **オブジェクト指向** | InspectionRecord → AcceptanceStandard の関連 |
| **トレーサビリティ** | 手動修正履歴・FB情報を記録 |
| **自動判定** | 公差チェック・合否判定を自動実行 |
| **権限管理** | ロール別のアクセス制御（RLS + API） |
| **監査証跡** | すべての操作を audit_logs に記録 |

---

**このビジネスロジックに基づいて、Phase 1～4 が実装されています。**
