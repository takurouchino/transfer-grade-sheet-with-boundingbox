# OCR検査記録照合アプリケーション 改善計画書 v2.0

**作成日**: 2025年10月3日  
**バージョン**: 2.0  
**ステータス**: 提案中

---

## 目次

1. [改善概要](#1-改善概要)
2. [現状分析](#2-現状分析)
3. [改善要件詳細](#3-改善要件詳細)
4. [データベース再設計](#4-データベース再設計)
5. [UI/UX改善](#5-uiux改善)
6. [実装計画](#6-実装計画)
7. [移行計画](#7-移行計画)
8. [リスク管理](#8-リスク管理)
9. [テスト計画](#9-テスト計画)
10. [スケジュール](#10-スケジュール)

---

## 1. 改善概要

### 1.1 目的

本アプリケーションの使いやすさとデータ管理の柔軟性を向上させ、検査業務の更なる効率化とヒューマンエラーの削減を図る。

**重要**: 本プロジェクトでは**完全新規のデータベースを構築**します。既存DBからの移行は行わず、新しく設計したデータスキーマを新規Supabaseプロジェクトに適用します。

### 1.2 主要な改善項目

| 項目 | 現状 | 改善後 |
|------|------|--------|
| OCR UI配置 | 左右配置（左：マスタ、右：OCR結果） | 上下配置（上：OCR操作、下：データ表示） |
| 検査記録表示 | 単一セクション | 2セクション（基本情報 + 詳細寸法・外観） |
| 測定箇所管理 | 固定（A～J） | 動的追加・削除可能 |
| マスタデータ管理 | 個別登録のみ | CSV一括インポート・エクスポート対応 |
| データベース | - | 新規設計・新規構築 |

### 1.3 期待効果

- **業務効率**: OCR操作とデータ確認の同時可視化により作業時間20%削減
- **柔軟性**: 測定箇所の動的管理により新製品対応が迅速化
- **データ管理**: CSV連携により既存データの移行・活用が容易化
- **保守性**: データベース最適化によりパフォーマンス向上

---

## 2. 現状分析

### 2.1 プロジェクト構成

#### 2.1.1 新規プロジェクト方針

**本プロジェクトは完全新規構築です：**
- 既存システムとは独立した新規アプリケーション
- 新規Supabaseプロジェクトを使用
- 新しく設計したデータスキーマを適用
- 既存データの移行は不要

#### 2.1.2 想定UI構成（新規実装）

```
components/
├── inspection/
│   ├── inspection-record-viewer-v2.tsx（2セクション表示）
│   ├── basic-info-section.tsx（基本情報セクション）
│   ├── dimension-results-section.tsx（寸法測定結果）
│   ├── appearance-results-section.tsx（外観検査結果）
│   ├── ocr-operation-panel.tsx（OCR操作パネル）
│   └── feedback-input-modal.tsx（フィードバック入力）
├── master-data/
│   ├── measurement-location-manager.tsx（測定箇所管理）
│   ├── appearance-item-manager.tsx（外観検査項目管理）
│   ├── csv-import-modal.tsx（CSVインポート）
│   └── csv-export-modal.tsx（CSVエクスポート）
└── ui/
    └── dynamic-data-table.tsx（動的データテーブル）
```

### 2.2 設計課題

#### 2.2.1 UI/UX設計課題

1. **OCR操作とデータ確認の統合**
   - 上下配置でOCR処理中も全体が見渡せる設計が必要
   - プレビューとデータ表示の同時表示

2. **測定箇所の柔軟性**
   - A～Jに限定せず、任意の数の測定箇所に対応
   - 新製品追加時も柔軟に対応

3. **表示の階層化**
   - 基本情報と詳細情報を明確に分離
   - タブまたはセクションで切り替え可能

#### 2.2.2 データ管理設計課題

1. **マスタデータの効率的な登録**
   - 大量マスタを一括登録できるCSVインポート
   - テンプレート機能で入力を効率化

2. **データベース構造の最適化**
   - 正規化されたテーブル設計
   - 動的データ（測定箇所、外観検査項目）の柔軟な管理
   - パフォーマンスを考慮したインデックス設計

---

## 3. 改善要件詳細

### 3.1 UI/UX改善要件

#### 3.1.1 OCR UI レイアウト変更

**現状（左右配置）:**
```
┌─────────────────┬─────────────────┐
│                 │                 │
│  マスタ情報     │   OCR操作       │
│  (参照データ)   │   + 結果表示    │
│                 │                 │
└─────────────────┴─────────────────┘
```

**改善後（上下配置）:**
```
┌─────────────────────────────────┐
│                                 │
│  OCR読み取り操作エリア          │
│  - ファイルアップロード         │
│  - OCR処理実行                  │
│  - プレビュー表示               │
│                                 │
├─────────────────────────────────┤
│                                 │
│  データ表示エリア               │
│  ┌────────────┬────────────┐    │
│  │ マスタ情報 │ 読取結果   │    │
│  │ リファレンス│ OCR抽出値  │    │
│  └────────────┴────────────┘    │
│                                 │
└─────────────────────────────────┘
```

**実装要件:**
- 上部: 40%の高さでOCR操作UI
- 下部: 60%の高さでデータ表示
- レスポンシブ対応（モバイルでは縦スクロール）

#### 3.1.2 2セクション表示構成

**セクション1: 基本情報検査記録表**

| カテゴリ | 項目名 | 読取資料 | アクション区分 | リファレンス値 | OCR読取結果 | OCR読取精度 | FB |
|---------|--------|---------|--------------|--------------|-----------|-----------|-----|
| 受入情報 | グレード | 検査成績表 | 照合 | NM-810FC | NM-810FC | 0.98 | |
| 受入情報 | 容器番号 | 検査成績表 | 転記 | - | 252296～252297 | 0.95 | |
| 図面情報 | 寸法図面番号 | 検査成績表 | 照合 | DWG-001 | DWG-001 | 0.92 | |
| 図面情報 | 組立図面番号 | 検査成績表 | 照合 | ASM-001 | ASM-001 | 0.93 | |
| 検査結果 | 非破壊検査 | 検査成績表 | 判定 | 合格 | 合格 | 0.97 | |
| 検査結果 | 外観検査 | 検査成績表 | 判定 | 合格 | 合格 | 0.96 | |
| 検査結果 | 色調検査 | 検査成績表 | 判定 | 合格 | 合格 | 0.94 | |

**注**: フィールド名（product_grade, container_no等）は開発用の情報であり、ユーザー画面には表示しない。

**アクション区分の動作:**
- **照合**: OCR読取結果がリファレンス値と一致しない場合、セルを赤色表示
- **転記**: OCR読取結果をそのまま記録（色判定なし）
- **判定**: 合格/不合格の判定結果を表示（不合格は赤色）

**セクション2: 詳細寸法・外観検査記録表**

**寸法測定結果:**

| 容器No | 測定A | 測定B | 測定C | 測定D | ... | 測定J | 判定 |
|--------|-------|-------|-------|-------|-----|-------|------|
| 252296 | 12.87 | 1000.0 | 238.74 | 215.27 | ... | 239.94 | ○ |
| 252297 | - | 1000.0 | 238.74 | 215.13 | ... | 239.94 | ○ |

**表示ルール:**
- 列数: マスタ登録で設定した測定箇所数に応じて可変（A～Z, AA～ZZまで対応）
- 行数: 検査記録表に記載される容器数に応じて可変
- セル色分け:
  - 緑: 測定範囲内
  - 赤: 測定範囲外
  - 空欄: データなし

**外観検査結果:**

| 容器No | 外観検査項目1 | 外観検査項目2 | ... | 判定 |
|--------|--------------|--------------|-----|------|
| 252296 | 合格 | 合格 | ... | ○ |
| 252297 | 合格 | 合格 | ... | ○ |

**実装要件:**
- 動的テーブル生成（React Table または TanStack Table 使用）
- 仮想スクロール対応（大量データ対応）
- Excel風のセル編集機能

#### 3.1.3 フィードバック（FB）機能

各項目に「FB」列を追加し、以下の情報を記録：
- 修正内容
- 修正理由
- 修正者
- 修正日時

**実装方法:**
```typescript
interface FeedbackLog {
  fieldName: string;
  originalValue: any;
  correctedValue: any;
  reason: string;
  correctedBy: string;
  correctedAt: string;
}
```

### 3.2 マスタデータ管理機能強化

#### 3.2.1 測定箇所の動的管理

**現状:**
```typescript
// 固定の測定箇所（A～J）
dimension_a_method, dimension_a_tolerance, dimension_a_range, ...
dimension_j_method, dimension_j_tolerance, dimension_j_range
```

**改善後:**
```typescript
// 動的な測定箇所管理
interface MeasurementLocation {
  id: string;
  code: string; // "A", "B", "C", ..., "AA", "AB", ...
  name: string; // "外径", "内径", "高さ", ...
  method: string;
  tolerance: { plus: number; minus: number };
  range: { min: number; max: number };
  frequency: string;
  order: number; // 表示順序
  isActive: boolean;
}

// acceptance_standardsテーブルに関連付け
{
  product_grade: "NM-810FC",
  measurement_locations: MeasurementLocation[], // JSONB配列
  ...
}
```

**UI機能:**
1. **追加**: 「測定箇所を追加」ボタンで新規追加
2. **編集**: 各測定箇所の設定を個別編集
3. **削除**: 不要な測定箇所を削除（論理削除）
4. **並び替え**: ドラッグ&ドロップで表示順序変更

#### 3.2.2 CSV インポート・エクスポート機能

**インポート仕様:**

CSVフォーマット例:
```csv
product_grade,dimension_drawing,assembly_drawing,shell_material,measurement_A_min,measurement_A_max,measurement_A_tolerance_plus,measurement_A_tolerance_minus,...
NM-810FC,DWG-001,ASM-001,A5052TD-H32,12.75,13.00,0.0,-0.25,...
NM-820FC,DWG-002,ASM-002,A5052TD-H32,13.75,14.00,0.0,-0.25,...
```

**機能要件:**
1. **バリデーション**:
   - 必須項目チェック（product_grade）
   - データ型チェック（数値、文字列）
   - 重複チェック（既存グレードとの照合）
   - 範囲チェック（公差、測定範囲の妥当性）

2. **エラーハンドリング**:
   - 行単位でのエラー検出
   - エラー詳細の表示
   - エラー行のスキップまたは修正

3. **プレビュー機能**:
   - インポート前にデータプレビュー
   - 既存データとの差分表示
   - 上書き/新規作成の選択

**エクスポート仕様:**
1. **フォーマット**: CSV, Excel (XLSX)
2. **フィルタリング**: アクティブなマスタのみ、全マスタ
3. **テンプレート**: 空のCSVテンプレートのダウンロード

**実装ツール:**
- CSV解析: `papaparse`
- Excel生成: `xlsx`
- バリデーション: `zod`

#### 3.2.3 外観検査項目の動的管理

寸法測定と同様に、外観検査項目も動的に追加・削除可能にする。

```typescript
interface AppearanceInspectionItem {
  id: string;
  code: string; // "A1", "A2", ...
  name: string; // "キズ", "変形", "塗装", ...
  criteria: string; // 判定基準
  order: number;
  isActive: boolean;
}
```

### 3.3 OCR読み取り仕様変更

#### 3.3.1 プロンプトベースの抽出

**現状:**
- 固定されたフィールドパターンでの抽出
- テンプレートマッチング方式

**改善後:**
- LLM（Gemini）への動的プロンプト生成
- マスタ設定に基づいた抽出項目の自動調整

```typescript
// プロンプト生成例
function generateOCRPrompt(masterData: AcceptanceStandard) {
  const measurementLocations = masterData.measurement_locations;
  const appearanceItems = masterData.appearance_items;
  
  return `
以下の画像から検査記録表のデータを抽出してください。

抽出項目:
1. 基本情報
   - グレード (product_grade)
   - 容器番号範囲 (container_no_start, container_no_end)
   - 寸法図面番号 (dimension_drawing)
   - 組立図面番号 (assembly_drawing)

2. 寸法測定結果（各容器ごと）
${measurementLocations.map(loc => `   - ${loc.code}: ${loc.name}`).join('\n')}

3. 外観検査結果（各容器ごと）
${appearanceItems.map(item => `   - ${item.code}: ${item.name}`).join('\n')}

4. 検査結果
   - 非破壊検査結果 (ndt_result)
   - 外観検査結果 (appearance_result)
   - 色調検査結果 (color_tone_result)

出力形式: JSON
  `;
}
```

---

## 4. データベース設計（新規構築）

**重要**: 既存DBの移行ではなく、完全新規のデータベースを構築します。

### 4.1 データベース構築方針

1. **新規Supabaseプロジェクト**
   - プロジェクトURL: https://pdvogiqutjijgfsjkahp.supabase.co
   - Anon Key: （要件定義書に記載）
   - PostgreSQL 15.x

2. **初期セットアップ**
   - 全テーブルを新規作成
   - 初期マスタデータの投入（CSVインポートで実施）
   - テストデータの作成

3. **環境構成**
   - Production環境: 本番用
   - Preview環境: 開発・テスト用

### 4.2 新規テーブル構造

#### 4.1.1 measurement_locations（測定箇所マスタ）

```sql
CREATE TABLE measurement_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    acceptance_standard_id UUID NOT NULL REFERENCES acceptance_standards(id) ON DELETE CASCADE,
    code VARCHAR(10) NOT NULL, -- "A", "B", ..., "AA", "AB", ...
    name VARCHAR(100) NOT NULL, -- "外径", "内径", "高さ", ...
    method TEXT, -- 測定方法
    tolerance JSONB, -- {"plus": 0.0, "minus": -0.25}
    range JSONB, -- {"min": 12.75, "max": 13.00}
    frequency TEXT, -- 測定頻度
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    UNIQUE(acceptance_standard_id, code)
);

CREATE INDEX idx_measurement_locations_standard ON measurement_locations(acceptance_standard_id);
CREATE INDEX idx_measurement_locations_order ON measurement_locations(acceptance_standard_id, display_order);
```

#### 4.1.2 appearance_inspection_items（外観検査項目マスタ）

```sql
CREATE TABLE appearance_inspection_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    acceptance_standard_id UUID NOT NULL REFERENCES acceptance_standards(id) ON DELETE CASCADE,
    code VARCHAR(10) NOT NULL, -- "A1", "A2", ...
    name VARCHAR(100) NOT NULL, -- "キズ", "変形", ...
    criteria TEXT, -- 判定基準
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    UNIQUE(acceptance_standard_id, code)
);

CREATE INDEX idx_appearance_items_standard ON appearance_inspection_items(acceptance_standard_id);
CREATE INDEX idx_appearance_items_order ON appearance_inspection_items(acceptance_standard_id, display_order);
```

#### 4.1.3 dimension_measurement_results（寸法測定結果）

```sql
CREATE TABLE dimension_measurement_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inspection_record_id UUID NOT NULL REFERENCES acceptance_inspection_records(id) ON DELETE CASCADE,
    container_no TEXT NOT NULL,
    measurement_location_id UUID NOT NULL REFERENCES measurement_locations(id),
    measured_value NUMERIC(10, 2),
    is_within_tolerance BOOLEAN,
    ocr_confidence NUMERIC(3, 2),
    manually_corrected BOOLEAN DEFAULT false,
    feedback_log JSONB, -- {"original": 12.5, "corrected": 12.87, "reason": "OCR誤認識", ...}
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    UNIQUE(inspection_record_id, container_no, measurement_location_id)
);

CREATE INDEX idx_dimension_results_record ON dimension_measurement_results(inspection_record_id);
CREATE INDEX idx_dimension_results_container ON dimension_measurement_results(container_no);
CREATE INDEX idx_dimension_results_location ON dimension_measurement_results(measurement_location_id);
```

#### 4.1.4 appearance_inspection_results（外観検査結果）

```sql
CREATE TABLE appearance_inspection_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inspection_record_id UUID NOT NULL REFERENCES acceptance_inspection_records(id) ON DELETE CASCADE,
    container_no TEXT NOT NULL,
    inspection_item_id UUID NOT NULL REFERENCES appearance_inspection_items(id),
    result TEXT, -- "合格", "不合格", etc.
    is_pass BOOLEAN,
    ocr_confidence NUMERIC(3, 2),
    manually_corrected BOOLEAN DEFAULT false,
    feedback_log JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    UNIQUE(inspection_record_id, container_no, inspection_item_id)
);

CREATE INDEX idx_appearance_results_record ON appearance_inspection_results(inspection_record_id);
CREATE INDEX idx_appearance_results_container ON appearance_inspection_results(container_no);
CREATE INDEX idx_appearance_results_item ON appearance_inspection_results(inspection_item_id);
```

### 4.3 acceptance_standards テーブル

**測定箇所は別テーブルに正規化:**

```sql
CREATE TABLE acceptance_standards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_grade TEXT NOT NULL UNIQUE,
    standard_dimension_drawing TEXT,
    standard_assembly_drawing TEXT,
    
    -- 材質情報
    shell_part_name TEXT,
    shell_standard_material TEXT,
    shell_flange_part_name TEXT,
    shell_flange_standard_material TEXT,
    cover_ring_part_name TEXT,
    cover_ring_standard_material TEXT,
    
    -- 管理情報
    is_active BOOLEAN DEFAULT true,
    version INTEGER DEFAULT 1,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_acceptance_standards_grade ON acceptance_standards(product_grade);
CREATE INDEX idx_acceptance_standards_active ON acceptance_standards(is_active);
```

### 4.4 acceptance_inspection_records テーブル

```sql
CREATE TABLE acceptance_inspection_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- 基本情報
    product_grade TEXT,
    container_no_start TEXT,
    container_no_end TEXT,
    quantity INTEGER,
    dimension_drawing TEXT,
    assembly_drawing TEXT,
    
    -- 検査結果（自動集計）
    total_containers INTEGER,
    passed_containers INTEGER,
    failed_containers INTEGER,
    
    -- 検査判定
    ndt_result TEXT,
    appearance_result TEXT,
    color_tone_result TEXT,
    overall_pass_fail BOOLEAN,
    
    -- ファイル関連
    inspection_report_file_id UUID REFERENCES uploaded_files(id),
    mill_sheet_file_id UUID REFERENCES uploaded_files(id),
    material_report_file_id UUID REFERENCES uploaded_files(id),
    
    -- 承認ワークフロー
    approval_status TEXT DEFAULT 'pending',
    approved_by UUID REFERENCES auth.users(id),
    approved_at TIMESTAMPTZ,
    
    -- FB集計
    feedback_summary JSONB,
    
    -- OCR・AI処理状況
    ocr_status TEXT DEFAULT 'pending',
    ocr_processed_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_inspection_records_grade ON acceptance_inspection_records(product_grade);
CREATE INDEX idx_inspection_records_status ON acceptance_inspection_records(approval_status);
CREATE INDEX idx_inspection_records_date ON acceptance_inspection_records(created_at);
```

### 4.5 初期セットアップ計画

#### 4.5.1 データベースセットアップ手順

**Step 1: Supabaseプロジェクト確認**
```bash
# プロジェクト情報確認
# URL: https://pdvogiqutjijgfsjkahp.supabase.co
# Dashboard でプロジェクト状態を確認
```

**Step 2: 全テーブル作成**
```sql
-- 1. 認証・ユーザー管理系
-- user_profiles, companies テーブル作成

-- 2. ファイル管理系
-- uploaded_files テーブル作成

-- 3. マスタデータ系
-- acceptance_standards テーブル作成
-- measurement_locations テーブル作成
-- appearance_inspection_items テーブル作成

-- 4. 検査データ系
-- acceptance_inspection_records テーブル作成
-- dimension_measurement_results テーブル作成
-- appearance_inspection_results テーブル作成

-- 5. システム管理系
-- system_config, audit_logs テーブル作成
```

**Step 3: インデックス作成**
```sql
-- 全テーブルのインデックスを作成
-- （各テーブル定義に含まれるINDEX作成文を実行）
```

**Step 4: RLS（Row Level Security）設定**
```sql
-- 各テーブルにRLSポリシーを設定
-- セキュリティ設計に基づいてアクセス制御を実装
```

**Step 5: 初期データ投入**
```sql
-- システム設定の初期値
INSERT INTO system_config (category, key, value) VALUES
('ocr', 'confidence_threshold', '0.8'),
('ocr', 'max_file_size', '52428800');

-- 初期ユーザー作成（管理者）は Supabase Auth で実施
```

#### 4.5.2 テストデータ作成

**開発・テスト用のサンプルデータを作成:**

```sql
-- サンプルマスタデータ
INSERT INTO acceptance_standards (product_grade, standard_dimension_drawing) VALUES
('NM-810FC', 'DWG-810FC-001'),
('NM-820FC', 'DWG-820FC-001');

-- サンプル測定箇所
INSERT INTO measurement_locations (acceptance_standard_id, code, name, range, tolerance) VALUES
((SELECT id FROM acceptance_standards WHERE product_grade = 'NM-810FC'), 
 'A', '外径', '{"min": 12.75, "max": 13.00}'::jsonb, '{"plus": 0.0, "minus": -0.25}'::jsonb);

-- 10～20件程度のテストデータを作成
```

---

## 5. UI/UX改善

### 5.1 コンポーネント設計

#### 5.1.1 新規コンポーネント一覧

```typescript
components/
├── inspection/
│   ├── inspection-record-viewer-v2.tsx // 新：2セクション表示
│   ├── basic-info-section.tsx // 新：基本情報セクション
│   ├── dimension-results-section.tsx // 新：寸法測定結果セクション
│   ├── appearance-results-section.tsx // 新：外観検査結果セクション
│   ├── ocr-operation-panel.tsx // 新：OCR操作パネル（上部）
│   └── feedback-input-modal.tsx // 新：FB入力モーダル
├── master-data/
│   ├── measurement-location-manager.tsx // 新：測定箇所管理
│   ├── appearance-item-manager.tsx // 新：外観検査項目管理
│   ├── csv-import-modal.tsx // 新：CSVインポート
│   └── csv-export-modal.tsx // 新：CSVエクスポート
└── ui/
    └── dynamic-data-table.tsx // 新：動的データテーブル
```

#### 5.1.2 コンポーネント詳細設計

**inspection-record-viewer-v2.tsx**
```typescript
interface InspectionRecordViewerV2Props {
  recordId: string;
}

export function InspectionRecordViewerV2({ recordId }: InspectionRecordViewerV2Props) {
  return (
    <div className="flex flex-col h-screen">
      {/* 上部: OCR操作エリア（40%） */}
      <div className="h-[40%] border-b">
        <OCROperationPanel recordId={recordId} />
      </div>
      
      {/* 下部: データ表示エリア（60%） */}
      <div className="h-[60%] overflow-auto">
        <Tabs defaultValue="basic">
          <TabsList>
            <TabsTrigger value="basic">基本情報</TabsTrigger>
            <TabsTrigger value="dimensions">寸法測定</TabsTrigger>
            <TabsTrigger value="appearance">外観検査</TabsTrigger>
          </TabsList>
          
          <TabsContent value="basic">
            <BasicInfoSection recordId={recordId} />
          </TabsContent>
          
          <TabsContent value="dimensions">
            <DimensionResultsSection recordId={recordId} />
          </TabsContent>
          
          <TabsContent value="appearance">
            <AppearanceResultsSection recordId={recordId} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
```

**ocr-operation-panel.tsx**
```typescript
export function OCROperationPanel({ recordId }: { recordId: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <div className="p-4 space-y-4">
      {/* ファイルアップロードエリア */}
      <div className="border-2 border-dashed rounded-lg p-8">
        <FileUploadZone
          onFileSelect={setFile}
          accept=".pdf,.png,.jpg,.jpeg"
        />
      </div>

      {/* プレビューエリア */}
      {preview && (
        <div className="flex gap-4">
          <div className="w-1/2">
            <h3 className="font-medium mb-2">画像プレビュー</h3>
            <img src={preview} alt="Preview" className="w-full border rounded" />
          </div>
          <div className="w-1/2">
            <h3 className="font-medium mb-2">OCR処理状況</h3>
            <ProcessingStatus />
          </div>
        </div>
      )}

      {/* 操作ボタン */}
      <div className="flex justify-end gap-2">
        <Button onClick={handleOCRProcess} disabled={!file || processing}>
          {processing ? <Loader2 className="animate-spin" /> : <Scan />}
          OCR処理開始
        </Button>
      </div>
    </div>
  );
}
```

**dimension-results-section.tsx**
```typescript
export function DimensionResultsSection({ recordId }: { recordId: string }) {
  const { data: results, isLoading } = useDimensionResults(recordId);
  const { data: locations } = useMeasurementLocations();

  // 動的な列定義
  const columns = useMemo(() => [
    { accessorKey: 'container_no', header: '容器No' },
    ...locations.map(loc => ({
      accessorKey: loc.code,
      header: loc.name,
      cell: ({ row, column }) => {
        const value = row.getValue(column.id);
        const isWithinTolerance = checkTolerance(value, loc.range, loc.tolerance);
        return (
          <div className={cn(
            "p-2 text-center",
            isWithinTolerance ? "bg-green-100" : "bg-red-100"
          )}>
            {value ?? '-'}
          </div>
        );
      }
    })),
    { accessorKey: 'judgment', header: '判定' }
  ], [locations]);

  return (
    <DynamicDataTable
      columns={columns}
      data={results}
      loading={isLoading}
      virtualScrolling={true}
    />
  );
}
```

**measurement-location-manager.tsx**
```typescript
export function MeasurementLocationManager({ standardId }: { standardId: string }) {
  const [locations, setLocations] = useState<MeasurementLocation[]>([]);

  return (
    <div className="space-y-4">
      <div className="flex justify-between">
        <h3 className="font-medium">測定箇所一覧</h3>
        <Button onClick={handleAddLocation}>
          <Plus className="h-4 w-4 mr-1" />
          測定箇所を追加
        </Button>
      </div>

      <DndContext onDragEnd={handleDragEnd}>
        <SortableContext items={locations}>
          {locations.map((location) => (
            <SortableItem key={location.id} id={location.id}>
              <Card className="p-4">
                <div className="flex items-center gap-4">
                  <GripVertical className="h-5 w-5 text-gray-400 cursor-move" />
                  <div className="flex-1 grid grid-cols-6 gap-2">
                    <Input value={location.code} disabled />
                    <Input value={location.name} onChange={...} />
                    <Select value={location.method} onValueChange={...}>...</Select>
                    <Input type="number" value={location.range.min} onChange={...} />
                    <Input type="number" value={location.range.max} onChange={...} />
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => handleEdit(location)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(location.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </SortableItem>
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
}
```

**csv-import-modal.tsx**
```typescript
export function CSVImportModal({ onImportComplete }: { onImportComplete: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any[]>([]);
  const [errors, setErrors] = useState<ValidationError[]>([]);

  const handleFileSelect = async (file: File) => {
    const text = await file.text();
    const result = Papa.parse(text, { header: true });
    
    // バリデーション
    const validationResult = validateImportData(result.data);
    setErrors(validationResult.errors);
    setPreview(result.data);
  };

  const handleImport = async () => {
    if (errors.length > 0) {
      toast.error('エラーがあります。修正してから再度インポートしてください');
      return;
    }

    // インポート実行
    const response = await fetch('/api/master-data/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: preview })
    });

    if (response.ok) {
      toast.success('インポートが完了しました');
      onImportComplete();
    }
  };

  return (
    <Dialog>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>CSVインポート</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* ファイル選択 */}
          <div>
            <input type="file" accept=".csv" onChange={(e) => handleFileSelect(e.target.files[0])} />
          </div>

          {/* プレビュー */}
          {preview.length > 0 && (
            <div>
              <h4 className="font-medium mb-2">プレビュー（最初の10件）</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    {Object.keys(preview[0]).map(key => (
                      <TableHead key={key}>{key}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.slice(0, 10).map((row, i) => (
                    <TableRow key={i}>
                      {Object.values(row).map((val, j) => (
                        <TableCell key={j}>{val}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* エラー表示 */}
          {errors.length > 0 && (
            <Alert variant="destructive">
              <AlertTitle>エラーが見つかりました</AlertTitle>
              <AlertDescription>
                <ul className="list-disc list-inside">
                  {errors.map((err, i) => (
                    <li key={i}>行{err.row}: {err.message}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>キャンセル</Button>
          <Button onClick={handleImport} disabled={errors.length > 0}>
            インポート実行
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

### 5.2 レスポンシブ対応

#### 5.2.1 ブレークポイント設定

```typescript
// tailwind.config.ts
module.exports = {
  theme: {
    screens: {
      'sm': '640px',   // スマートフォン
      'md': '768px',   // タブレット
      'lg': '1024px',  // 小型デスクトップ
      'xl': '1280px',  // 標準デスクトップ
      '2xl': '1536px', // 大型デスクトップ
    }
  }
}
```

#### 5.2.2 レイアウト調整

```tsx
// モバイル: 縦スクロール
<div className="flex flex-col lg:flex-row">
  <div className="w-full lg:w-1/2">...</div>
  <div className="w-full lg:w-1/2">...</div>
</div>

// タブレット: 可変グリッド
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  ...
</div>
```

---

## 6. 実装計画

### 6.1 開発フェーズ

#### Phase 1: データベース設計・構築（2週間）

**Week 1: スキーマ設計・作成**
- [x] 新テーブル設計確定
- [ ] テーブル作成SQLスクリプト作成
- [ ] インデックス作成SQLスクリプト作成
- [ ] RLSポリシー設計・作成
- [ ] ローカル開発環境でのDB構築・検証

**Week 2: 初期データ投入・テスト**
- [ ] テストデータ作成スクリプト作成
- [ ] システム初期設定データ投入
- [ ] サンプルマスタデータ作成
- [ ] Preview環境でのDB構築
- [ ] データ整合性検証
- [ ] パフォーマンステスト

**成果物:**
- [ ] テーブル作成SQL（全テーブル）
- [ ] インデックス作成SQL
- [ ] RLSポリシーSQL
- [ ] 初期データ投入SQL
- [ ] テストデータ作成SQL
- [ ] DB構築手順書
- [ ] テスト報告書

**注意点:**
- 既存データの移行は不要（新規構築のため）
- バックアップ・ロールバック計画は簡略化（新規環境のため）
- 段階的な移行ではなく、一括でDB構築

#### Phase 2: API層の実装（2週間）

**Week 1:**
- [ ] 測定箇所CRUD API実装
  - `GET /api/measurement-locations?standard_id=xxx`
  - `POST /api/measurement-locations`
  - `PATCH /api/measurement-locations/:id`
  - `DELETE /api/measurement-locations/:id`
  - `POST /api/measurement-locations/reorder`

- [ ] 外観検査項目CRUD API実装
  - `GET /api/appearance-items?standard_id=xxx`
  - `POST /api/appearance-items`
  - `PATCH /api/appearance-items/:id`
  - `DELETE /api/appearance-items/:id`

**Week 2:**
- [ ] 寸法測定結果API実装
  - `GET /api/dimension-results?record_id=xxx`
  - `POST /api/dimension-results/batch` (一括登録)
  - `PATCH /api/dimension-results/:id` (手動修正)

- [ ] 外観検査結果API実装
  - `GET /api/appearance-results?record_id=xxx`
  - `POST /api/appearance-results/batch`
  - `PATCH /api/appearance-results/:id`

- [ ] CSVインポート/エクスポートAPI実装
  - `POST /api/master-data/import`
  - `GET /api/master-data/export`
  - `GET /api/master-data/template` (CSVテンプレート)

**成果物:**
- [ ] API仕様書（更新版）
- [ ] API単体テスト
- [ ] Postmanコレクション

#### Phase 3: UI コンポーネント実装（3週間）

**Week 1: OCR操作パネル**
- [ ] `ocr-operation-panel.tsx` 実装
- [ ] ファイルアップロード機能
- [ ] プレビュー表示機能
- [ ] OCR処理進捗表示

**Week 2: 2セクション表示**
- [ ] `inspection-record-viewer-v2.tsx` 実装
- [ ] `basic-info-section.tsx` 実装
- [ ] `dimension-results-section.tsx` 実装
- [ ] `appearance-results-section.tsx` 実装
- [ ] 動的データテーブルコンポーネント実装

**Week 3: マスタ管理UI**
- [ ] `measurement-location-manager.tsx` 実装
- [ ] `appearance-item-manager.tsx` 実装
- [ ] `csv-import-modal.tsx` 実装
- [ ] `csv-export-modal.tsx` 実装
- [ ] ドラッグ&ドロップ並び替え機能

**成果物:**
- [ ] コンポーネントライブラリ
- [ ] Storybookドキュメント
- [ ] UIテスト

#### Phase 4: OCR処理ロジック改修（2週間）

**Week 1:**
- [ ] プロンプト生成ロジック実装
- [ ] 動的項目抽出ロジック実装
- [ ] 抽出結果のマッピング処理

**Week 2:**
- [ ] OCR結果の検証ロジック実装
- [ ] FB（フィードバック）機能実装
- [ ] エラーハンドリング強化

**成果物:**
- [ ] OCR処理仕様書（更新版）
- [ ] テストケース
- [ ] 性能テスト報告書

#### Phase 5: 統合テスト・調整（2週間）

**Week 1:**
- [ ] 機能統合テスト
- [ ] データフロー検証
- [ ] パフォーマンステスト
- [ ] バグ修正

**Week 2:**
- [ ] ユーザー受け入れテスト（UAT）
- [ ] フィードバック対応
- [ ] ドキュメント整備
- [ ] リリース準備

**成果物:**
- [ ] テスト報告書
- [ ] 操作マニュアル
- [ ] リリースノート

### 6.2 技術スタック

#### 6.2.1 追加ライブラリ

```json
{
  "dependencies": {
    // データテーブル
    "@tanstack/react-table": "^8.10.0",
    "@tanstack/react-virtual": "^3.0.0",
    
    // CSV処理
    "papaparse": "^5.4.1",
    "xlsx": "^0.18.5",
    
    // ドラッグ&ドロップ
    "@dnd-kit/core": "^6.0.8",
    "@dnd-kit/sortable": "^7.0.2",
    "@dnd-kit/utilities": "^3.2.1",
    
    // バリデーション
    "zod": "^3.22.4",
    
    // ファイル処理
    "react-dropzone": "^14.2.3"
  },
  "devDependencies": {
    // テスト
    "@testing-library/react": "^14.0.0",
    "@testing-library/user-event": "^14.5.0",
    "vitest": "^1.0.0",
    
    // Storybook
    "@storybook/react": "^7.5.0",
    "@storybook/addon-essentials": "^7.5.0"
  }
}
```

### 6.3 コーディング規約

#### 6.3.1 コンポーネント命名規則

```typescript
// ✅ Good
export function MeasurementLocationManager() {}
export function CSVImportModal() {}
export function DimensionResultsSection() {}

// ❌ Bad
export function MeasurementLocMgr() {}
export function CSVModal() {}
export function DimSection() {}
```

#### 6.3.2 API エンドポイント命名規則

```
GET    /api/measurement-locations         # 一覧取得
POST   /api/measurement-locations         # 新規作成
GET    /api/measurement-locations/:id     # 詳細取得
PATCH  /api/measurement-locations/:id     # 更新
DELETE /api/measurement-locations/:id     # 削除
POST   /api/measurement-locations/reorder # 並び替え
POST   /api/measurement-locations/batch   # 一括操作
```

#### 6.3.3 型定義規則

```typescript
// types/measurement-location.ts
export interface MeasurementLocation {
  id: string;
  acceptance_standard_id: string;
  code: string;
  name: string;
  method: string | null;
  tolerance: { plus: number; minus: number } | null;
  range: { min: number; max: number } | null;
  frequency: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MeasurementLocationCreateInput {
  acceptance_standard_id: string;
  code: string;
  name: string;
  method?: string;
  tolerance?: { plus: number; minus: number };
  range?: { min: number; max: number };
  frequency?: string;
  display_order?: number;
}

export interface MeasurementLocationUpdateInput {
  name?: string;
  method?: string;
  tolerance?: { plus: number; minus: number };
  range?: { min: number; max: number };
  frequency?: string;
  display_order?: number;
  is_active?: boolean;
}
```

---

## 7. デプロイ計画

**注意**: 既存システムからの移行ではなく、完全新規アプリケーションとしてデプロイします。

### 7.1 本番環境デプロイ手順

#### 7.1.1 デプロイ前準備（1週間前）

1. **環境準備**
   - [ ] Supabaseプロジェクトの最終確認
   - [ ] Vercelプロジェクトの作成・設定
   - [ ] 環境変数の設定完了確認
   - [ ] ドメイン設定（必要な場合）

2. **動作確認**
   - [ ] Preview環境での全機能テスト完了
   - [ ] パフォーマンステスト完了
   - [ ] セキュリティチェック完了
   - [ ] UAT（ユーザー受け入れテスト）完了

3. **ドキュメント準備**
   - [ ] 操作マニュアル完成
   - [ ] リリースノート作成
   - [ ] 問い合わせ対応手順確認

#### 7.1.2 デプロイ当日（所要時間: 2時間）

**Step 1: データベース最終セットアップ（30分）**
```bash
# 1. Production環境のDBに全テーブル作成
psql -h pdvogiqutjijgfsjkahp.supabase.co -U postgres -f setup_001_create_tables.sql

# 2. インデックス作成
psql -h pdvogiqutjijgfsjkahp.supabase.co -U postgres -f setup_002_create_indexes.sql

# 3. RLSポリシー適用
psql -h pdvogiqutjijgfsjkahp.supabase.co -U postgres -f setup_003_apply_rls.sql

# 4. 初期データ投入
psql -h pdvogiqutjijgfsjkahp.supabase.co -U postgres -f setup_004_initial_data.sql
```

**Step 2: データベース検証（15分）**
```sql
-- 1. テーブル存在確認
SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;

-- 2. インデックス確認
SELECT indexname, tablename FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename, indexname;

-- 3. RLS有効化確認
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true;

-- 4. 初期データ確認
SELECT 'system_config' as table_name, COUNT(*) FROM system_config;
```

**Step 3: アプリケーションデプロイ（30分）**
```bash
# 1. Vercelにデプロイ
vercel --prod

# 2. 環境変数確認
vercel env ls --environment production

# 3. ビルド成功確認
vercel inspect [deployment-url]
```

**Step 4: 動作確認（30分）**
```bash
# 1. ヘルスチェック
curl https://your-app.vercel.app/api/health

# 2. 主要機能の動作確認
# - ログイン機能
# - マスタデータ一覧表示
# - マスタデータ新規作成
# - CSV インポート
# - CSV エクスポート
# - OCR処理（サンプルファイルで確認）
# - 検査記録作成

# 3. パフォーマンス確認
# - ページ読み込み時間
# - API レスポンスタイム
```

**Step 5: サービス公開（15分）**
```bash
# 1. モニタリング設定確認
# - Vercel Analytics
# - Supabase Dashboard

# 2. ユーザー通知
# - リリース通知メール送信
# - ドキュメントサイト公開

# 3. サポート体制開始
```

#### 7.1.3 デプロイ後モニタリング（1週間）

**Day 1-3: 集中モニタリング**
- [ ] エラーログ監視（1時間ごと）
- [ ] パフォーマンスメトリクス確認
- [ ] ユーザーフィードバック収集
- [ ] データベース接続状況確認

**Day 4-7: 通常モニタリング**
- [ ] エラーログ監視（1日1回）
- [ ] データ整合性確認（週1回）
- [ ] パフォーマンスレポート作成
- [ ] ユーザー満足度調査

**モニタリングクエリ:**
```sql
-- テーブル使用状況確認
SELECT 
    schemaname,
    tablename,
    n_tup_ins as inserts,
    n_tup_upd as updates,
    n_tup_del as deletes,
    n_live_tup as live_rows
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- データ整合性確認（外部キー）
SELECT 
    COUNT(*) as orphaned_measurement_locations
FROM measurement_locations m
WHERE NOT EXISTS (
    SELECT 1 FROM acceptance_standards a WHERE a.id = m.acceptance_standard_id
);

SELECT 
    COUNT(*) as orphaned_dimension_results
FROM dimension_measurement_results d
WHERE NOT EXISTS (
    SELECT 1 FROM acceptance_inspection_records r WHERE r.id = d.inspection_record_id
);

-- パフォーマンス確認（スロークエリ）
SELECT 
    query,
    mean_exec_time,
    calls
FROM pg_stat_statements
WHERE mean_exec_time > 100
ORDER BY mean_exec_time DESC
LIMIT 10;
```

### 7.2 トラブルシューティング計画

**注意**: 新規構築のため、ロールバックではなくトラブルシューティングとして対応します。

#### 7.2.1 緊急対応判断基準

以下のいずれかに該当する場合、緊急対応を実施：

1. **重大なシステム障害**
   - エラー率が5%以上
   - レスポンスタイムが目標値の3倍以上
   - ログイン不可などの重大機能障害

2. **データベース障害**
   - データベース接続不可
   - クエリタイムアウト頻発
   - データ整合性エラー

3. **セキュリティ問題**
   - 不正アクセスの検知
   - データ漏洩の疑い

#### 7.2.2 緊急対応手順

**Phase 1: 状況確認・一時停止（15分）**
```bash
# 1. エラーログ確認
# Vercel Dashboard でエラーログを確認
# Supabase Dashboard でDB状態を確認

# 2. 影響範囲の特定
# - 全機能停止 or 一部機能のみ
# - ユーザー数への影響

# 3. 必要に応じて一時停止
# Vercel で一時的にメンテナンスページ表示
```

**Phase 2: 問題切り分け（15分）**
```bash
# 1. アプリケーション側の問題か確認
curl https://your-app.vercel.app/api/health

# 2. データベース側の問題か確認
psql -h pdvogiqutjijgfsjkahp.supabase.co -U postgres -c "SELECT 1;"

# 3. ネットワーク・外部サービスの問題か確認
# Gemini API の状態確認
```

**Phase 3: 応急処置（30分）**

**アプリケーション問題の場合:**
```bash
# 前のデプロイメントにロールバック
vercel rollback [deployment-id]

# または問題のある機能を無効化
vercel env add FEATURE_FLAG_XXX false --environment production
vercel --prod
```

**データベース問題の場合:**
```sql
-- 問題のあるテーブル・インデックスを特定
SELECT * FROM pg_stat_activity WHERE state = 'active' AND wait_event_type IS NOT NULL;

-- 必要に応じてインデックス再構築
REINDEX INDEX CONCURRENTLY idx_problem_index;

-- または問題のあるクエリをキャンセル
SELECT pg_cancel_backend(pid) FROM pg_stat_activity WHERE query LIKE '%problem_query%';
```

**Phase 4: 恒久対策・再開（60分）**
```bash
# 1. 根本原因の修正
# コード修正、設定変更等

# 2. 修正内容のデプロイ
vercel --prod

# 3. 動作確認
# 主要機能の動作確認

# 4. サービス再開
# メンテナンスページ解除
# ユーザー通知
```

**Phase 5: 事後対応**
```bash
# 1. インシデントレポート作成
# - 発生日時・時刻
# - 影響範囲
# - 原因
# - 対応内容
# - 再発防止策

# 2. ユーザーへの説明・お詫び

# 3. 再発防止策の実施
```

### 7.3 デプロイ検証チェックリスト

#### 7.3.1 デプロイ前チェック

- [ ] Preview環境での全機能テスト完了
- [ ] データベースセットアップスクリプトの動作確認
- [ ] 環境変数の設定確認
- [ ] ドキュメント（操作マニュアル等）の準備完了
- [ ] サポート体制の確認
- [ ] 作業手順書の最終レビュー
- [ ] 関係者への連絡完了

#### 7.3.2 デプロイ中チェック

- [ ] データベーステーブル作成完了確認
- [ ] インデックス作成完了確認
- [ ] RLSポリシー適用完了確認
- [ ] 初期データ投入完了確認
- [ ] アプリケーションビルド成功確認
- [ ] 環境変数の反映確認

#### 7.3.3 デプロイ後チェック

**データベース:**
- [ ] 全テーブルが作成されている
- [ ] 全インデックスが作成されている
- [ ] RLSポリシーが適用されている
- [ ] 初期データが投入されている
- [ ] 外部キー制約が正しく設定されている

**機能確認:**
- [ ] ログイン機能
- [ ] マスタデータ一覧表示
- [ ] マスタデータ作成・編集・削除
- [ ] 検査記録一覧表示
- [ ] 検査記録詳細表示
- [ ] OCR処理
- [ ] CSV インポート
- [ ] CSV エクスポート
- [ ] 測定箇所の動的追加・削除
- [ ] 外観検査項目の動的追加・削除

**パフォーマンス:**
- [ ] ページ読み込み時間（2秒以内）
- [ ] API レスポンスタイム（500ms以内）
- [ ] OCR処理時間（従来と同等）
- [ ] データベースクエリ実行時間

---

## 8. リスク管理

### 8.1 リスク一覧

| ID | リスク | 影響度 | 発生確率 | 対策 | 担当 |
|----|--------|--------|---------|------|------|
| R01 | データベース構築失敗 | 高 | 低 | Preview環境での事前検証、手順書の厳格化 | DB担当 |
| R02 | デプロイ失敗 | 高 | 低 | Preview環境での事前検証、段階的デプロイ | 全体 |
| R03 | 新UI操作性の問題 | 中 | 中 | ユーザーテスト実施、フィードバック収集、段階的ロールアウト | UI担当 |
| R04 | パフォーマンス劣化 | 中 | 中 | ベンチマークテスト、インデックス最適化、キャッシュ戦略 | 全体 |
| R05 | OCR精度低下 | 中 | 低 | プロンプト最適化、テストケース拡充 | AI担当 |
| R06 | CSV インポートデータ不正 | 低 | 中 | バリデーション強化、エラーハンドリング充実 | API担当 |
| R07 | 動的テーブルのバグ | 中 | 中 | 単体テスト、統合テスト、段階的リリース | UI担当 |
| R08 | デプロイ時の想定外のエラー | 中 | 中 | 詳細な作業手順、Preview環境での事前確認 | 全体 |

### 8.2 リスク対策詳細

#### R01: データベース構築失敗

**予防策:**
1. **Preview環境での事前検証**
   ```bash
   # Preview環境でDB構築テスト
   psql -h preview.supabase.co -U postgres -f setup_all.sql
   
   # 構築結果の確認
   psql -h preview.supabase.co -U postgres -c "\dt"
   psql -h preview.supabase.co -U postgres -c "\di"
   ```

2. **SQLスクリプトの検証**
   ```bash
   # 構文チェック
   psql -h localhost -U postgres --dry-run -f setup_all.sql
   
   # ローカル環境でのテスト実行
   docker run -e POSTGRES_PASSWORD=postgres postgres:15
   psql -h localhost -U postgres -f setup_all.sql
   ```

3. **段階的な構築**
   - Phase 1: テーブル作成のみ
   - Phase 2: インデックス作成
   - Phase 3: RLSポリシー適用
   - Phase 4: 初期データ投入
   
   各フェーズで検証を実施

**発生時対応:**
1. エラー内容の特定（ログ確認）
2. 問題箇所の修正
3. 影響を受けたオブジェクトの削除
4. 再実行
5. 必要に応じてSupabaseプロジェクトの再作成

#### R03: 新UI操作性の問題

**予防策:**
1. **ユーザーテスト（UAT）**
   - テストユーザー: 5名以上
   - テスト期間: 1週間
   - フィードバック収集方法: アンケート、インタビュー

2. **段階的ロールアウト**
   - Phase 1: 内部ユーザー（1週間）
   - Phase 2: ベータユーザー（2週間）
   - Phase 3: 全ユーザー

3. **操作ガイド・ヘルプ**
   - 操作マニュアル作成
   - 動画チュートリアル
   - コンテキストヘルプ（?アイコン）

**発生時対応:**
1. フィードバック収集
2. 優先度付け（高・中・低）
3. 高優先度問題の即時修正
4. 中・低優先度は次回リリースで対応

#### R04: パフォーマンス劣化

**予防策:**
1. **ベンチマークテスト**
   ```typescript
   // パフォーマンス測定
   const start = performance.now();
   await fetchInspectionRecords();
   const end = performance.now();
   console.log(`Fetch time: ${end - start}ms`);
   
   // 目標: 500ms以内
   expect(end - start).toBeLessThan(500);
   ```

2. **インデックス最適化**
   ```sql
   -- スロークエリログ分析
   SELECT 
       query,
       mean_exec_time,
       calls
   FROM pg_stat_statements
   WHERE mean_exec_time > 100
   ORDER BY mean_exec_time DESC
   LIMIT 10;
   
   -- 必要に応じてインデックス追加
   CREATE INDEX idx_dimension_results_lookup 
   ON dimension_measurement_results(inspection_record_id, container_no);
   ```

3. **キャッシュ戦略**
   - Next.js ISR でマスタデータキャッシュ
   - React Query で API レスポンスキャッシュ
   - Redis でセッションキャッシュ（将来的に）

**発生時対応:**
1. APM（Application Performance Monitoring）でボトルネック特定
2. データベースクエリの最適化
3. キャッシュ戦略の見直し
4. 必要に応じてスケールアップ

---

## 9. テスト計画

### 9.1 単体テスト

#### 9.1.1 API テスト

```typescript
// __tests__/api/measurement-locations.test.ts
import { describe, it, expect } from 'vitest';
import { createMocks } from 'node-mocks-http';
import handler from '@/app/api/measurement-locations/route';

describe('/api/measurement-locations', () => {
  it('should create a new measurement location', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {
        acceptance_standard_id: 'test-id',
        code: 'A',
        name: '外径',
        method: '外径測定器',
        tolerance: { plus: 0.0, minus: -0.25 },
        range: { min: 12.75, max: 13.00 }
      }
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(201);
    expect(JSON.parse(res._getData())).toHaveProperty('id');
  });

  it('should return validation error for invalid data', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {
        code: 'A',
        // acceptance_standard_id missing
      }
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(400);
    expect(JSON.parse(res._getData())).toHaveProperty('error');
  });
});
```

#### 9.1.2 コンポーネントテスト

```typescript
// __tests__/components/measurement-location-manager.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MeasurementLocationManager } from '@/components/master-data/measurement-location-manager';

describe('MeasurementLocationManager', () => {
  it('should render measurement locations', () => {
    render(<MeasurementLocationManager standardId="test-id" />);
    
    expect(screen.getByText('測定箇所一覧')).toBeInTheDocument();
    expect(screen.getByText('測定箇所を追加')).toBeInTheDocument();
  });

  it('should add a new measurement location', async () => {
    render(<MeasurementLocationManager standardId="test-id" />);
    
    const addButton = screen.getByText('測定箇所を追加');
    fireEvent.click(addButton);
    
    // モーダルが開く
    expect(screen.getByText('測定箇所追加')).toBeInTheDocument();
    
    // フォーム入力
    fireEvent.change(screen.getByLabelText('コード'), { target: { value: 'K' } });
    fireEvent.change(screen.getByLabelText('名称'), { target: { value: '高さ' } });
    
    // 保存
    fireEvent.click(screen.getByText('保存'));
    
    // API呼び出しを待つ
    await screen.findByText('測定箇所を追加しました');
  });
});
```

### 9.2 統合テスト

#### 9.2.1 データフローテスト

```typescript
// __tests__/integration/inspection-flow.test.ts
describe('Inspection Data Flow', () => {
  it('should complete full inspection workflow', async () => {
    // 1. マスタデータ作成
    const standard = await createAcceptanceStandard({
      product_grade: 'TEST-001',
      measurement_locations: [
        { code: 'A', name: '外径', range: { min: 10, max: 15 } }
      ]
    });

    // 2. 検査記録作成
    const record = await createInspectionRecord({
      product_grade: 'TEST-001'
    });

    // 3. OCR処理
    const ocrResult = await processOCR(record.id, testImageFile);
    expect(ocrResult.status).toBe('completed');

    // 4. 寸法測定結果保存
    const dimResults = await saveDimensionResults(record.id, {
      container_no: '001',
      measurements: { A: 12.5 }
    });

    // 5. 検証
    expect(dimResults[0].is_within_tolerance).toBe(true);

    // 6. 承認
    const approved = await approveInspectionRecord(record.id);
    expect(approved.approval_status).toBe('approved');
  });
});
```

#### 9.2.2 CSV インポート/エクスポートテスト

```typescript
// __tests__/integration/csv-import-export.test.ts
describe('CSV Import/Export', () => {
  it('should import and export master data correctly', async () => {
    // 1. CSVファイル準備
    const csvContent = `
product_grade,dimension_drawing,assembly_drawing
TEST-001,DWG-001,ASM-001
TEST-002,DWG-002,ASM-002
    `.trim();

    // 2. インポート
    const importResult = await importCSV(csvContent);
    expect(importResult.success_count).toBe(2);
    expect(importResult.error_count).toBe(0);

    // 3. データ確認
    const standards = await fetchAcceptanceStandards();
    expect(standards).toHaveLength(2);
    expect(standards[0].product_grade).toBe('TEST-001');

    // 4. エクスポート
    const exportedCSV = await exportCSV();
    expect(exportedCSV).toContain('TEST-001');
    expect(exportedCSV).toContain('TEST-002');

    // 5. エクスポートしたCSVを再インポート
    const reimportResult = await importCSV(exportedCSV);
    expect(reimportResult.success_count).toBe(2);
  });
});
```

### 9.3 パフォーマンステスト

#### 9.3.1 負荷テスト

```typescript
// __tests__/performance/load-test.ts
import { performance } from 'perf_hooks';

describe('Performance Tests', () => {
  it('should handle 100 concurrent requests', async () => {
    const requests = Array.from({ length: 100 }, (_, i) => 
      fetch('/api/inspection-records?page=1&limit=20')
    );

    const start = performance.now();
    const responses = await Promise.all(requests);
    const end = performance.now();

    const allSuccessful = responses.every(r => r.ok);
    expect(allSuccessful).toBe(true);
    
    const avgTime = (end - start) / 100;
    expect(avgTime).toBeLessThan(500); // 平均500ms以内
  });

  it('should render large dimension table efficiently', async () => {
    // 100容器 × 10測定箇所 = 1000セル
    const largeDataset = generateLargeDimensionData(100, 10);

    const start = performance.now();
    render(<DimensionResultsSection data={largeDataset} />);
    const end = performance.now();

    expect(end - start).toBeLessThan(1000); // 1秒以内
  });
});
```

### 9.4 ユーザー受け入れテスト（UAT）

#### 9.4.1 テストシナリオ

**シナリオ1: マスタデータ登録**
1. ログイン
2. マスタデータ管理画面に遷移
3. 「新規作成」ボタンクリック
4. 基本情報入力
5. 測定箇所追加（3箇所）
6. 外観検査項目追加（2項目）
7. 保存
8. 一覧画面で確認

**期待結果:**
- 入力した内容が正しく保存される
- 一覧画面に新規マスタが表示される
- 測定箇所と外観検査項目が設定した数だけ表示される

**シナリオ2: CSV一括インポート**
1. マスタデータ管理画面
2. 「CSVインポート」ボタンクリック
3. CSVファイル選択
4. プレビュー確認
5. インポート実行
6. 完了メッセージ確認
7. 一覧画面でデータ確認

**期待結果:**
- CSVファイルが正常にアップロードされる
- プレビューでデータが正しく表示される
- インポート後、すべてのデータが登録される
- エラーがある場合、適切なエラーメッセージが表示される

**シナリオ3: OCR処理と検査記録作成**
1. 検査記録一覧画面
2. 「新規検査記録」ボタンクリック
3. 検査成績表ファイルアップロード
4. OCR処理実行
5. 抽出結果確認
6. 必要に応じて手動修正
7. 寸法測定結果確認（色分け）
8. 外観検査結果確認
9. 保存

**期待結果:**
- ファイルが正常にアップロードされる
- OCR処理が完了し、結果が表示される
- 測定範囲内の値は緑色、範囲外は赤色で表示される
- 手動修正が正しく反映される
- すべてのデータが保存される

**シナリオ4: 動的な測定箇所追加**
1. マスタデータ編集画面
2. 測定箇所セクション展開
3. 「測定箇所を追加」ボタンクリック
4. コード・名称・測定方法等入力
5. 保存
6. 検査記録画面で新しい測定箇所が表示されることを確認

**期待結果:**
- 新しい測定箇所が追加される
- 表示順序が正しい
- 検査記録の寸法測定表に新しい列が追加される

#### 9.4.2 UAT チェックリスト

**機能テスト:**
- [ ] ログイン/ログアウト
- [ ] マスタデータ一覧表示
- [ ] マスタデータ新規作成
- [ ] マスタデータ編集
- [ ] マスタデータ削除
- [ ] 測定箇所の動的追加・削除
- [ ] 外観検査項目の動的追加・削除
- [ ] CSVインポート（正常系）
- [ ] CSVインポート（異常系: エラーハンドリング）
- [ ] CSVエクスポート
- [ ] 検査記録一覧表示
- [ ] 検査記録新規作成
- [ ] OCR処理
- [ ] OCR結果の手動修正
- [ ] 寸法測定結果の色分け表示
- [ ] 外観検査結果の入力
- [ ] フィードバック（FB）入力
- [ ] 検査記録承認

**UI/UX テスト:**
- [ ] レイアウト（上下配置）が適切
- [ ] 基本情報セクションの表示が見やすい
- [ ] 寸法測定結果表の動的列数対応
- [ ] 外観検査結果表の動的列数対応
- [ ] ドラッグ&ドロップ並び替えが直感的
- [ ] ボタン・リンクが分かりやすい
- [ ] エラーメッセージが適切
- [ ] ローディング表示が適切
- [ ] レスポンシブ対応（PC・タブレット・スマホ）

**パフォーマンステスト:**
- [ ] ページ読み込み速度（2秒以内）
- [ ] OCR処理速度（従来と同等）
- [ ] 大量データ表示（100行以上）
- [ ] CSVインポート速度（1000件: 30秒以内）

---

## 10. スケジュール

### 10.1 全体スケジュール

```
2025年10月～2026年1月（4ヶ月）

Phase 1: データベース再設計・マイグレーション
  10/03 - 10/17（2週間）

Phase 2: API層の実装
  10/18 - 10/31（2週間）

Phase 3: UIコンポーネント実装
  11/01 - 11/21（3週間）

Phase 4: OCR処理ロジック改修
  11/22 - 12/05（2週間）

Phase 5: 統合テスト・調整
  12/06 - 12/19（2週間）

バッファ期間
  12/20 - 01/02（2週間）

本番環境移行
  01/03 - 01/10（1週間）
```

### 10.2 詳細スケジュール（ガントチャート形式）

| タスク | 開始日 | 終了日 | 期間 | 担当 | 依存関係 |
|--------|--------|--------|------|------|---------|
| **Phase 1: DB再設計** |
| 新テーブル設計確定 | 10/03 | 10/07 | 5日 | DB担当 | - |
| マイグレーションスクリプト作成 | 10/08 | 10/10 | 3日 | DB担当 | 設計確定 |
| テストデータ作成 | 10/10 | 10/11 | 2日 | DB担当 | - |
| ローカル環境検証 | 10/11 | 10/13 | 3日 | DB担当 | スクリプト作成 |
| データ移行スクリプト作成 | 10/14 | 10/15 | 2日 | DB担当 | - |
| ステージング環境マイグレーション | 10/16 | 10/17 | 2日 | DB担当 | すべて |
| **Phase 2: API実装** |
| 測定箇所CRUD API | 10/18 | 10/21 | 4日 | API担当 | DB完了 |
| 外観検査項目CRUD API | 10/21 | 10/23 | 3日 | API担当 | - |
| 寸法測定結果API | 10/24 | 10/26 | 3日 | API担当 | - |
| 外観検査結果API | 10/27 | 10/28 | 2日 | API担当 | - |
| CSV インポート/エクスポートAPI | 10/29 | 10/31 | 3日 | API担当 | - |
| **Phase 3: UI実装** |
| OCR操作パネル | 11/01 | 11/05 | 5日 | UI担当 | API完了 |
| 基本情報セクション | 11/06 | 11/08 | 3日 | UI担当 | - |
| 寸法測定結果セクション | 11/09 | 11/13 | 5日 | UI担当 | - |
| 外観検査結果セクション | 11/14 | 11/16 | 3日 | UI担当 | - |
| マスタ管理UI | 11/17 | 11/21 | 5日 | UI担当 | - |
| **Phase 4: OCR改修** |
| プロンプト生成ロジック | 11/22 | 11/26 | 5日 | AI担当 | UI完了 |
| 動的項目抽出ロジック | 11/27 | 11/30 | 4日 | AI担当 | - |
| FB機能実装 | 12/01 | 12/03 | 3日 | AI担当 | - |
| エラーハンドリング強化 | 12/04 | 12/05 | 2日 | AI担当 | - |
| **Phase 5: テスト** |
| 単体テスト | 12/06 | 12/09 | 4日 | 全員 | 実装完了 |
| 統合テスト | 12/10 | 12/13 | 4日 | 全員 | 単体テスト |
| UAT | 12/14 | 12/17 | 4日 | 全員 | 統合テスト |
| バグ修正・調整 | 12/18 | 12/19 | 2日 | 全員 | UAT |
| **バッファ期間** |
| 予備日・ドキュメント整備 | 12/20 | 01/02 | 14日 | 全員 | - |
| **本番移行** |
| 移行前準備 | 01/03 | 01/05 | 3日 | 全員 | すべて |
| 本番環境移行 | 01/06 | 01/06 | 1日 | 全員 | 準備完了 |
| 移行後モニタリング | 01/07 | 01/10 | 4日 | 全員 | 移行完了 |

### 10.3 マイルストーン

| マイルストーン | 日付 | 成果物 |
|---------------|------|--------|
| M1: DB設計完了 | 10/17 | マイグレーションスクリプト、移行手順書 |
| M2: API完成 | 10/31 | API仕様書、Postmanコレクション |
| M3: UI完成 | 11/21 | コンポーネントライブラリ、Storybook |
| M4: OCR改修完了 | 12/05 | OCR処理仕様書、テストケース |
| M5: 統合テスト完了 | 12/13 | テスト報告書 |
| M6: UAT完了 | 12/17 | UAT報告書、操作マニュアル |
| M7: 本番リリース | 01/06 | リリースノート |

---

## 11. 成果物一覧

### 11.1 ドキュメント

- [x] 改善計画書（本ドキュメント）
- [ ] データベース設計書（更新版）
- [ ] API仕様書（更新版）
- [ ] UI設計書
- [ ] OCR処理仕様書（更新版）
- [ ] テスト計画書
- [ ] テスト報告書
- [ ] 操作マニュアル
- [ ] 移行手順書
- [ ] ロールバック手順書
- [ ] リリースノート

### 11.2 コード

**データベース:**
- [ ] マイグレーションSQL（create_new_tables.sql）
- [ ] データ移行SQL（data_migration.sql）
- [ ] インデックス作成SQL（create_indexes.sql）
- [ ] 制約追加SQL（add_constraints.sql）

**API:**
- [ ] `/api/measurement-locations/*`
- [ ] `/api/appearance-items/*`
- [ ] `/api/dimension-results/*`
- [ ] `/api/appearance-results/*`
- [ ] `/api/master-data/import`
- [ ] `/api/master-data/export`
- [ ] `/api/master-data/template`

**コンポーネント:**
- [ ] `inspection-record-viewer-v2.tsx`
- [ ] `ocr-operation-panel.tsx`
- [ ] `basic-info-section.tsx`
- [ ] `dimension-results-section.tsx`
- [ ] `appearance-results-section.tsx`
- [ ] `measurement-location-manager.tsx`
- [ ] `appearance-item-manager.tsx`
- [ ] `csv-import-modal.tsx`
- [ ] `csv-export-modal.tsx`
- [ ] `dynamic-data-table.tsx`
- [ ] `feedback-input-modal.tsx`

**テスト:**
- [ ] 単体テストスイート
- [ ] 統合テストスイート
- [ ] パフォーマンステストスイート
- [ ] E2Eテストスイート

---

## 12. 承認

| 役割 | 氏名 | 承認日 | 署名 |
|------|------|--------|------|
| プロジェクトマネージャー | | | |
| システムアーキテクト | | | |
| データベース担当 | | | |
| フロントエンド担当 | | | |
| 品質保証担当 | | | |

---

## 変更履歴

| バージョン | 日付 | 変更者 | 変更内容 |
|-----------|------|--------|---------|
| 1.0 | 2025/10/03 | AI Assistant | 初版作成 |

---

**文書管理**
- **作成者**: AI Assistant  
- **レビュー日**: 2025年10月3日  
- **次回レビュー予定**: 2025年11月1日（Phase 3完了時）

