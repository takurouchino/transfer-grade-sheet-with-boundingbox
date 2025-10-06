# データベーステーブル リレーション図

**作成日**: 2025年10月6日  
**バージョン**: 2.0  
**ステータス**: 最新

---

## 1. テーブル一覧

### コアテーブル（12テーブル）

1. **acceptance_standards** - 受入規格標準（マスタ）
2. **measurement_locations** - 測定箇所マスタ
3. **appearance_inspection_items** - 外観検査項目マスタ
4. **part_items** - 部品情報マスタ（新規）
5. **acceptance_inspection_records** - 受入検査記録
6. **dimension_measurement_results** - 寸法測定結果
7. **appearance_inspection_results** - 外観検査結果
8. **part_item_results** - 部品情報結果（新規）
9. **uploaded_files** - アップロードファイル
10. **user_profiles** - ユーザープロファイル
11. **master_data** - マスタデータテンプレート
12. **system_config** - システム設定

---

## 2. リレーション図

```
acceptance_standards (受入規格標準マスタ)
├── measurement_locations (1対多) - 測定箇所マスタ
├── appearance_inspection_items (1対多) - 外観検査項目マスタ
└── part_items (1対多) - 部品情報マスタ【新規】

acceptance_inspection_records (検査記録)
├── dimension_measurement_results (1対多) - 寸法測定結果
│   └── measurement_locations (多対1) - 測定箇所マスタ
├── appearance_inspection_results (1対多) - 外観検査結果
│   └── appearance_inspection_items (多対1) - 外観検査項目マスタ
├── part_item_results (1対多) - 部品情報結果【新規】
│   └── part_items (多対1) - 部品情報マスタ
└── uploaded_files (1対多) - アップロードファイル

user_profiles (ユーザープロファイル)
└── acceptance_inspection_records (1対多) - 検査記録（作成者・承認者）
```

---

## 3. 詳細リレーション

### 3.1 acceptance_standards（受入規格標準マスタ）

**役割**: 製品グレードごとの受入規格を定義

**主キー**: `id` (UUID)

**子テーブル**:
- `measurement_locations` - 測定箇所（1対多）
  - FK: `acceptance_standard_id` → `acceptance_standards.id`
  - 関係: 1つの規格に対して複数の測定箇所

- `appearance_inspection_items` - 外観検査項目（1対多）
  - FK: `acceptance_standard_id` → `acceptance_standards.id`
  - 関係: 1つの規格に対して複数の外観検査項目

- `part_items` - 部品情報マスタ（1対多）【新規】
  - FK: `acceptance_standard_id` → `acceptance_standards.id`
  - 関係: 1つの規格に対して複数の部品情報
  - 削除動作: CASCADE（規格削除時に部品情報も削除）

**カラム**:
```sql
id                           UUID (PK)
product_grade                TEXT (UNIQUE) - 製品グレード
standard_dimension_drawing   TEXT - 寸法図面番号
standard_assembly_drawing    TEXT - 組立図面番号
shell_part_name              TEXT - シェル部品名（非推奨、part_itemsへ移行）
shell_standard_material      TEXT - シェル材質（非推奨、part_itemsへ移行）
shell_flange_part_name       TEXT - フランジ部品名（非推奨、part_itemsへ移行）
shell_flange_standard_material TEXT - フランジ材質（非推奨、part_itemsへ移行）
cover_ring_part_name         TEXT - カバーリング部品名（非推奨、part_itemsへ移行）
cover_ring_standard_material TEXT - カバーリング材質（非推奨、part_itemsへ移行）
is_active                    BOOLEAN - 有効/無効
version                      INTEGER - バージョン
created_by                   UUID - 作成者
updated_by                   UUID - 更新者
created_at                   TIMESTAMPTZ
updated_at                   TIMESTAMPTZ
```

---

### 3.2 measurement_locations（測定箇所マスタ）

**役割**: 各製品グレードの測定箇所を定義

**主キー**: `id` (UUID)

**親テーブル**:
- `acceptance_standards` (多対1)
  - FK: `acceptance_standard_id` → `acceptance_standards.id`

**子テーブル**:
- `dimension_measurement_results` (1対多)
  - FK: `measurement_location_id` → `measurement_locations.id`

**カラム**:
```sql
id                      UUID (PK)
acceptance_standard_id  UUID (FK) - 規格ID
code                    VARCHAR(10) - 測定箇所コード（A, B, C...）
name                    VARCHAR(100) - 測定箇所名（外径、内径等）
method                  TEXT - 測定方法（ノギス、マイクロ等）
tolerance               JSONB - 公差 {"plus": 0.0, "minus": -0.25}
range                   JSONB - 測定範囲 {"min": 12.75, "max": 13.00}
frequency               TEXT - 測定頻度（全数、1/5等）
display_order           INTEGER - 表示順序
is_active               BOOLEAN
created_at              TIMESTAMPTZ
updated_at              TIMESTAMPTZ
UNIQUE(acceptance_standard_id, code)
```

---

### 3.3 appearance_inspection_items（外観検査項目マスタ）

**役割**: 各製品グレードの外観検査項目を定義

**主キー**: `id` (UUID)

**親テーブル**:
- `acceptance_standards` (多対1)
  - FK: `acceptance_standard_id` → `acceptance_standards.id`

**子テーブル**:
- `appearance_inspection_results` (1対多)
  - FK: `inspection_item_id` → `appearance_inspection_items.id`

**カラム**:
```sql
id                      UUID (PK)
acceptance_standard_id  UUID (FK) - 規格ID
code                    VARCHAR(10) - 項目コード（A1, A2...）
name                    VARCHAR(100) - 項目名（キズ、変形等）
criteria                TEXT - 判定基準
display_order           INTEGER - 表示順序
is_active               BOOLEAN
created_at              TIMESTAMPTZ
updated_at              TIMESTAMPTZ
UNIQUE(acceptance_standard_id, code)
```

---

### 3.4 part_items（部品情報マスタ）【新規】

**役割**: 各製品グレードの部品情報を動的に管理

**主キー**: `id` (UUID)

**親テーブル**:
- `acceptance_standards` (多対1)
  - FK: `acceptance_standard_id` → `acceptance_standards.id`
  - 削除動作: CASCADE

**子テーブル**:
- `part_item_results` (1対多)
  - FK: `part_item_id` → `part_items.id`

**カラム**:
```sql
id                      UUID (PK)
acceptance_standard_id  UUID (FK) - 規格ID
category                VARCHAR(100) - カテゴリ（部品名、型番番号、材質）
display_name            VARCHAR(255) - 表示名（シェル、フランジA等）
field_key               VARCHAR(255) - フィールドキー（shell_part等）
data_type               VARCHAR(50) - データ型（TEXT、NUMBER等）
reference_value         TEXT - 参照値（マスタの値）
source_document         VARCHAR(100) - 読取資料（ミルシート等）
action_type             VARCHAR(50) - アクション区分（comparison、transfer）
display_order           INTEGER - 表示順序
is_active               BOOLEAN
created_at              TIMESTAMPTZ
updated_at              TIMESTAMPTZ
UNIQUE(acceptance_standard_id, field_key)
```

**データ例**:
```sql
| category | display_name | field_key | reference_value | action_type |
|----------|--------------|-----------|-----------------|-------------|
| 部品名   | シェル       | shell_part | シェル          | transfer    |
| 材質     | シェル材質   | shell_material | A5052TD-H32 | comparison  |
| 部品名   | フランジA    | flange_a_part | フランジA    | transfer    |
| 材質     | フランジA材質 | flange_a_material | A5052BE-H112 | comparison |
```

---

### 3.5 acceptance_inspection_records（受入検査記録）

**役割**: 検査記録の基本情報

**主キー**: `id` (UUID)

**子テーブル**:
- `dimension_measurement_results` (1対多)
- `appearance_inspection_results` (1対多)
- `part_item_results` (1対多)【新規】
- `uploaded_files` (1対多)

**カラム**:
```sql
id                          UUID (PK)
product_grade               TEXT - 製品グレード
container_no_start          TEXT - 容器番号開始
container_no_end            TEXT - 容器番号終了
quantity                    INTEGER - 数量
dimension_drawing           TEXT - 寸法図面番号
assembly_drawing            TEXT - 組立図面番号
total_containers            INTEGER - 総容器数
passed_containers           INTEGER - 合格容器数
failed_containers           INTEGER - 不合格容器数
ndt_result                  TEXT - 非破壊検査結果
appearance_result           TEXT - 外観検査結果
color_tone_result           TEXT - 色調検査結果
overall_pass_fail           BOOLEAN - 総合合否
inspection_report_file_id   UUID (FK) - 検査成績表ファイル
mill_sheet_file_id          UUID (FK) - ミルシートファイル
material_report_file_id     UUID (FK) - 材料検査成績表ファイル
approval_status             TEXT - 承認ステータス
approved_by                 UUID (FK) - 承認者
approved_at                 TIMESTAMPTZ - 承認日時
rejection_reason            TEXT - 却下理由
feedback_summary            JSONB - フィードバックサマリー
ocr_status                  TEXT - OCRステータス
ocr_processed_at            TIMESTAMPTZ - OCR処理日時
inspector_name              TEXT - 検査員名
inspection_date             DATE - 検査日
status                      TEXT - ステータス
created_at                  TIMESTAMPTZ
updated_at                  TIMESTAMPTZ
```

---

### 3.6 dimension_measurement_results（寸法測定結果）

**役割**: 容器ごと・測定箇所ごとの寸法測定値

**主キー**: `id` (UUID)

**親テーブル**:
- `acceptance_inspection_records` (多対1)
  - FK: `inspection_record_id` → `acceptance_inspection_records.id`
  - 削除動作: CASCADE
  
- `measurement_locations` (多対1)
  - FK: `measurement_location_id` → `measurement_locations.id`

**カラム**:
```sql
id                       UUID (PK)
inspection_record_id     UUID (FK) - 検査記録ID
container_no             TEXT - 容器番号
measurement_location_id  UUID (FK) - 測定箇所ID
measured_value           NUMERIC(10,2) - 測定値
is_within_tolerance      BOOLEAN - 公差範囲内判定
ocr_confidence           NUMERIC(3,2) - OCR信頼度
manually_corrected       BOOLEAN - 手動修正フラグ
feedback_log             JSONB - フィードバック
created_at               TIMESTAMPTZ
updated_at               TIMESTAMPTZ
UNIQUE(inspection_record_id, container_no, measurement_location_id)
```

---

### 3.7 appearance_inspection_results（外観検査結果）

**役割**: 容器ごと・検査項目ごとの外観検査結果

**主キー**: `id` (UUID)

**親テーブル**:
- `acceptance_inspection_records` (多対1)
  - FK: `inspection_record_id` → `acceptance_inspection_records.id`
  - 削除動作: CASCADE
  
- `appearance_inspection_items` (多対1)
  - FK: `inspection_item_id` → `appearance_inspection_items.id`

**カラム**:
```sql
id                       UUID (PK)
inspection_record_id     UUID (FK) - 検査記録ID
container_no             TEXT - 容器番号
inspection_item_id       UUID (FK) - 検査項目ID
result                   TEXT - 検査結果（合格/不合格）
is_pass                  BOOLEAN - 合格判定
ocr_confidence           NUMERIC(3,2) - OCR信頼度
manually_corrected       BOOLEAN - 手動修正フラグ
feedback_log             JSONB - フィードバック
created_at               TIMESTAMPTZ
updated_at               TIMESTAMPTZ
UNIQUE(inspection_record_id, container_no, inspection_item_id)
```

---

### 3.8 part_item_results（部品情報結果）【新規】

**役割**: 検査記録ごとの部品情報の実測値

**主キー**: `id` (UUID)

**親テーブル**:
- `acceptance_inspection_records` (多対1)
  - FK: `inspection_record_id` → `acceptance_inspection_records.id`
  - 削除動作: CASCADE
  
- `part_items` (多対1)
  - FK: `part_item_id` → `part_items.id`

**カラム**:
```sql
id                       UUID (PK)
inspection_record_id     UUID (FK) - 検査記録ID
part_item_id             UUID (FK) - 部品情報マスタID
ocr_value                TEXT - OCR抽出値
ocr_confidence           NUMERIC(3,2) - OCR信頼度
is_match                 BOOLEAN - 照合結果（照合項目の場合）
manually_corrected       BOOLEAN - 手動修正フラグ
feedback_log             JSONB - フィードバック
created_at               TIMESTAMPTZ
updated_at               TIMESTAMPTZ
UNIQUE(inspection_record_id, part_item_id)
```

---

## 4. データフロー

### マスタ登録フロー

```
1. acceptance_standards を作成
   ├→ 2. measurement_locations を複数作成（測定A, B, C...）
   ├→ 3. appearance_inspection_items を複数作成（キズ、変形...）
   └→ 4. part_items を複数作成（シェル、フランジ、材質...）
```

### 検査記録作成フロー

```
1. acceptance_inspection_records を作成
   ├→ 2. uploaded_files をアップロード（検査成績表等）
   ├→ 3. OCR処理実行
   ├→ 4. dimension_measurement_results を複数作成（容器×測定箇所）
   ├→ 5. appearance_inspection_results を複数作成（容器×検査項目）
   └→ 6. part_item_results を複数作成（部品情報×1）
```

---

## 5. UI画面とテーブルの対応

### タブ1: 基本情報
**使用テーブル**:
- `acceptance_inspection_records` - 基本情報（グレード、容器番号等）
- `acceptance_standards` - マスタ参照値
- `part_items` - 部品情報マスタ（動的）
- `part_item_results` - 部品情報の実測値（動的）

### タブ2: 寸法測定情報
**使用テーブル**:
- `measurement_locations` - 測定箇所マスタ（方法、範囲、頻度）
- `dimension_measurement_results` - 実測値

### タブ3: 検査結果統合マトリックス
**使用テーブル**:
- `dimension_measurement_results` - 容器×測定箇所の測定値
- `acceptance_inspection_records` - 非破壊/外観/色調検査結果

---

## 6. インデックス一覧

### パフォーマンス最適化用インデックス

```sql
-- measurement_locations
CREATE INDEX idx_measurement_locations_standard ON measurement_locations(acceptance_standard_id);
CREATE INDEX idx_measurement_locations_order ON measurement_locations(acceptance_standard_id, display_order);

-- appearance_inspection_items
CREATE INDEX idx_appearance_items_standard ON appearance_inspection_items(acceptance_standard_id);
CREATE INDEX idx_appearance_items_order ON appearance_inspection_items(acceptance_standard_id, display_order);

-- part_items（新規）
CREATE INDEX idx_part_items_standard ON part_items(acceptance_standard_id);
CREATE INDEX idx_part_items_order ON part_items(acceptance_standard_id, display_order);
CREATE INDEX idx_part_items_active ON part_items(is_active);

-- dimension_measurement_results
CREATE INDEX idx_dimension_results_record ON dimension_measurement_results(inspection_record_id);
CREATE INDEX idx_dimension_results_container ON dimension_measurement_results(container_no);
CREATE INDEX idx_dimension_results_location ON dimension_measurement_results(measurement_location_id);

-- appearance_inspection_results
CREATE INDEX idx_appearance_results_record ON appearance_inspection_results(inspection_record_id);
CREATE INDEX idx_appearance_results_container ON appearance_inspection_results(container_no);
CREATE INDEX idx_appearance_results_item ON appearance_inspection_results(inspection_item_id);

-- part_item_results（新規）
CREATE INDEX idx_part_item_results_record ON part_item_results(inspection_record_id);
CREATE INDEX idx_part_item_results_item ON part_item_results(part_item_id);
```

---

## 7. CASCADE削除の動作

### acceptance_standards を削除した場合
```
acceptance_standards (削除)
  ├→ measurement_locations (CASCADE削除)
  ├→ appearance_inspection_items (CASCADE削除)
  └→ part_items (CASCADE削除)
```

### acceptance_inspection_records を削除した場合
```
acceptance_inspection_records (削除)
  ├→ dimension_measurement_results (CASCADE削除)
  ├→ appearance_inspection_results (CASCADE削除)
  └→ part_item_results (CASCADE削除)
```

---

## 8. データ整合性制約

### UNIQUE制約

1. `measurement_locations(acceptance_standard_id, code)`
   - 同じ規格内で測定箇所コードは重複不可

2. `appearance_inspection_items(acceptance_standard_id, code)`
   - 同じ規格内で検査項目コードは重複不可

3. `part_items(acceptance_standard_id, field_key)`
   - 同じ規格内でフィールドキーは重複不可

4. `dimension_measurement_results(inspection_record_id, container_no, measurement_location_id)`
   - 同じ検査記録・容器・測定箇所の組み合わせは1件のみ

5. `appearance_inspection_results(inspection_record_id, container_no, inspection_item_id)`
   - 同じ検査記録・容器・検査項目の組み合わせは1件のみ

6. `part_item_results(inspection_record_id, part_item_id)`
   - 同じ検査記録・部品情報の組み合わせは1件のみ

---

## 9. クエリ例

### マスタデータと関連情報を一括取得
```sql
SELECT 
  a.*,
  -- 測定箇所
  (SELECT json_agg(ml ORDER BY ml.display_order)
   FROM measurement_locations ml
   WHERE ml.acceptance_standard_id = a.id
     AND ml.is_active = true) as measurement_locations,
  -- 外観検査項目
  (SELECT json_agg(ai ORDER BY ai.display_order)
   FROM appearance_inspection_items ai
   WHERE ai.acceptance_standard_id = a.id
     AND ai.is_active = true) as appearance_items,
  -- 部品情報
  (SELECT json_agg(pi ORDER BY pi.display_order)
   FROM part_items pi
   WHERE pi.acceptance_standard_id = a.id
     AND pi.is_active = true) as part_items
FROM acceptance_standards a
WHERE a.product_grade = 'NM-810FC'
  AND a.is_active = true;
```

### 検査記録の全結果を取得
```sql
SELECT 
  r.*,
  -- 寸法測定結果
  (SELECT json_agg(dr)
   FROM dimension_measurement_results dr
   WHERE dr.inspection_record_id = r.id) as dimension_results,
  -- 外観検査結果
  (SELECT json_agg(ar)
   FROM appearance_inspection_results ar
   WHERE ar.inspection_record_id = r.id) as appearance_results,
  -- 部品情報結果
  (SELECT json_agg(pr)
   FROM part_item_results pr
   WHERE pr.inspection_record_id = r.id) as part_results
FROM acceptance_inspection_records r
WHERE r.id = '検査記録ID';
```

---

## 10. まとめ

### 新規追加テーブル（2つ）
1. **part_items** - 部品情報を動的管理
2. **part_item_results** - 部品情報の実測値保存

### リレーション数
- **acceptance_standards**: 3つの子テーブル（measurement_locations, appearance_inspection_items, part_items）
- **acceptance_inspection_records**: 3つの子テーブル（dimension_measurement_results, appearance_inspection_results, part_item_results）

### 設計の利点
- ✅ 部品情報を動的に追加・編集可能
- ✅ マスタ管理画面から柔軟に設定変更
- ✅ 既存の設計を壊さない拡張
- ✅ データの正規化とパフォーマンスの両立
