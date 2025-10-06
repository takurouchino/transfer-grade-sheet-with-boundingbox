# UI 3表分離修正計画書

**作成日**: 2025年10月6日  
**バージョン**: 1.1  
**ステータス**: 計画中  
**前回**: ui-table-format-fix-plan.md

---

## 1. 変更の目的

現在の基本情報検査記録表を、より詳細な3つの表に分離する。

### 変更前（現在の実装）
```
タブ1: 基本情報検査記録表（全項目を1つの表に統合）
  - 受入情報
  - 図面情報
  - 検査結果
```

### 変更後（要求仕様）
```
表1: 基本情報（独立した表）
  - グレード、容器番号、数量、検査日、検査員

表2: 標準受入れ検査情報（独立した表）
  - 寸法図面番号、組立図面番号
  - シェル製造番号、シェル材質
  - フランジ製造番号、フランジ材質

表3: 検査結果（独立した表）
  - 非破壊検査、外観検査、色調検査
```

---

## 2. 要件定義書の更新内容

### 更新箇所
- **セクション**: 2.2.2 基本情報検査記録表
- **要件ID**: REQ-UI-002-1（基本情報）、REQ-UI-002-2（検査結果）
- **変更内容**:
  - 8列構成 → 9列構成（データ型列を追加）
  - カテゴリを2種類に分離（基本情報、標準受入れ検査情報）
  - 検査結果を独立した表に分離

### 新しい列構成（9列）
| 列名 | 幅 | 説明 |
|------|-----|------|
| カテゴリ | 10% | 基本情報 / 標準受入れ検査情報 |
| 項目名 | 16% | グレード、容器番号等 |
| 読取資料 | 10% | 検査成績表、ミルシート等 |
| **データ型** | 8% | 文字列、数値、日付、真偽値 |
| アクション区分 | 10% | 照合/転記/手動入力 |
| 参照値 | 14% | マスタデータの値 |
| OCR読取結果 | 14% | OCR抽出値 |
| OCR信頼性 | 8% | 0～100% |
| FB | 5% | フィードバック |

---

## 3. 実装計画

### Phase 1: コンポーネント分離

#### Task 1-1: 基本情報表コンポーネント作成
**新規ファイル**: `components/inspection/basic-info-details-table.tsx`

**表示項目**:
| カテゴリ | 項目名 | データ型 | アクション区分 |
|---------|--------|---------|--------------|
| 基本情報 | グレード | 文字列 | 照合 |
| 基本情報 | 容器番号（開始） | 文字列 | 転記 |
| 基本情報 | 容器番号（終了） | 文字列 | 転記 |
| 基本情報 | 数量 | 数値 | 転記 |
| 基本情報 | 検査日 | 日付 | 転記 |
| 基本情報 | 検査員 | 文字列 | 転記 |

**所要時間**: 30分

---

#### Task 1-2: 標準受入れ検査情報表コンポーネント作成
**新規ファイル**: `components/inspection/standard-inspection-info-table.tsx`

**表示項目**:
| カテゴリ | 項目名 | データ型 | アクション区分 |
|---------|--------|---------|--------------|
| 標準受入れ検査情報 | 寸法図面番号 | 文字列 | 照合 |
| 標準受入れ検査情報 | 組立部品図面番号 | 文字列 | 照合 |
| 標準受入れ検査情報 | シェル製造番号 | 文字列 | 転記 |
| 標準受入れ検査情報 | シェル材質 | 文字列 | 照合 |
| 標準受入れ検査情報 | フランジ製造番号 | 文字列 | 転記 |
| 標準受入れ検査情報 | フランジ材質 | 文字列 | 照合 |

**注意**: シェルとフランジの情報は、データベーススキーマと照合して、実際に存在するカラムのみ表示する。

**所要時間**: 30分

---

#### Task 1-3: 検査結果表コンポーネント作成
**新規ファイル**: `components/inspection/inspection-results-summary-table.tsx`

**表示項目**:
| カテゴリ | 項目名 | データ型 | アクション区分 |
|---------|--------|---------|--------------|
| 検査結果 | 非破壊検査 | 文字列 | 判定 |
| 検査結果 | 外観検査 | 文字列 | 判定 |
| 検査結果 | 色調検査 | 文字列 | 判定 |

**特殊表示**:
- 合格: 緑色背景
- 不合格: 赤色背景
- 未検査: グレー背景

**所要時間**: 20分

---

### Phase 2: 既存コンポーネントの更新

#### Task 2-1: acceptance-record-detail.tsx の更新
**修正内容**:
- タブ構成を変更（3タブ → 5タブ）
  - タブ1: 基本情報
  - タブ2: 標準受入れ検査情報
  - タブ3: 検査結果
  - タブ4: 寸法測定結果表
  - タブ5: 外観検査結果表
- 新しい3つの表コンポーネントを統合
- データ取得ロジックを維持

**所要時間**: 30分

---

#### Task 2-2: basic-info-table.tsx の削除または非推奨化
**修正内容**:
- 現在の`basic-info-table.tsx`を削除
- または非推奨マークを付けて保存

**所要時間**: 5分

---

### Phase 3: データ型の追加実装

#### Task 3-1: データ型情報の定義
**新規ファイル**: `lib/types/field-data-types.ts`

```typescript
export type FieldDataType = 'string' | 'number' | 'date' | 'boolean';

export interface FieldMetadata {
  field_key: string;
  display_name: string;
  data_type: FieldDataType;
  source_document: string;
  action_type: 'comparison' | 'transfer' | 'judgment' | 'manual';
  category: string;
}

export const BASIC_INFO_FIELDS: FieldMetadata[] = [
  {
    field_key: 'product_grade',
    display_name: 'グレード',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'comparison',
    category: '基本情報'
  },
  // ... 他のフィールド
];

export const STANDARD_INSPECTION_INFO_FIELDS: FieldMetadata[] = [
  {
    field_key: 'dimension_drawing',
    display_name: '寸法図面番号',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'comparison',
    category: '標準受入れ検査情報'
  },
  // ... 他のフィールド
];

export const INSPECTION_RESULTS_FIELDS: FieldMetadata[] = [
  {
    field_key: 'ndt_result',
    display_name: '非破壊検査',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'judgment',
    category: '検査結果'
  },
  // ... 他のフィールド
];
```

**所要時間**: 20分

---

## 4. データ型の表示仕様

### 文字列 (string)
- **表示**: そのまま表示
- **編集**: テキスト入力

### 数値 (number)
- **表示**: 数値フォーマット（カンマ区切り）
- **編集**: 数値入力（小数点対応）

### 日付 (date)
- **表示**: YYYY-MM-DD形式
- **編集**: 日付ピッカー

### 真偽値 (boolean)
- **表示**: 〇/×または合格/不合格
- **編集**: トグルスイッチまたはドロップダウン

---

## 5. 実装スケジュール

```
Phase 1: コンポーネント分離（80分）
├─ [30分] Task 1-1: 基本情報表
├─ [30分] Task 1-2: 標準受入れ検査情報表
└─ [20分] Task 1-3: 検査結果表

Phase 2: 統合・更新（35分）
├─ [30分] Task 2-1: acceptance-record-detail更新
└─ [5分]  Task 2-2: 旧コンポーネント削除

Phase 3: データ型実装（20分）
└─ [20分] Task 3-1: データ型定義・表示

合計所要時間: 約2時間15分
```

---

## 6. データベーススキーマとの照合

### acceptance_inspection_records テーブル

実際に存在するカラムのみ表示する：

**基本情報**:
- ✅ product_grade (text)
- ✅ container_no_start (text)
- ✅ container_no_end (text)
- ✅ quantity (integer)
- ✅ inspection_date (date)
- ✅ inspector_name (text)

**標準受入れ検査情報**:
- ✅ dimension_drawing (text)
- ✅ assembly_drawing (text)
- ❌ shell_manufacturing_no → 存在しない
- ❌ shell_material_spec → 存在しない
- ❌ shell_flange_manufacturing_no → 存在しない
- ❌ shell_flange_material_spec → 存在しない

**対応方針**: 存在しないカラムは表示しない。または、将来の拡張のためにプレースホルダーとして表示。

**検査結果**:
- ✅ ndt_result (text)
- ✅ appearance_result (text)
- ✅ color_tone_result (text)

---

## 7. テスト計画

### Phase 1 テスト
- [ ] 基本情報表が6項目で表示される
- [ ] 標準受入れ検査情報表が2～6項目で表示される
- [ ] 検査結果表が3項目で表示される
- [ ] データ型列が正しく表示される

### Phase 2 テスト
- [ ] タブ構成が5タブになる
- [ ] 各タブが正常に切り替わる
- [ ] データが正しく表示される
- [ ] 編集機能が正常に動作する

### Phase 3 テスト
- [ ] データ型に応じた表示が正しい
- [ ] 数値フォーマットが正しい
- [ ] 日付フォーマットが正しい

---

## 8. リスク管理

### リスク1: データベーススキーマとの不整合
**影響**: 存在しないカラムを表示しようとしてエラー

**対策**: 
- 実際のテーブルスキーマを確認
- 存在するカラムのみ表示
- または、マイグレーションで不足カラムを追加

### リスク2: タブ数の増加によるUI複雑化
**影響**: ユーザーが迷う可能性

**対策**:
- 各タブに説明文を追加
- アクティブなタブを視覚的に強調
- 最初のタブ（基本情報）をデフォルトで表示

---

## 9. 実装の詳細仕様

### 共通テーブルコンポーネントの設計

**props構造**:
```typescript
interface TableProps {
  fields: FieldMetadata[];  // 表示するフィールド定義
  record: AcceptanceRecord;  // 検査記録データ
  masterData: any;           // マスタデータ
  onFieldChange: (fieldKey: string, value: any) => void;
  onFeedbackClick: (fieldKey: string) => void;
}
```

**利点**:
- コードの重複を削減
- 一貫したUI/UX
- メンテナンス性向上

---

## 10. 完了基準

### Phase 1
- [ ] 3つの新しいテーブルコンポーネントが作成される
- [ ] 各表に9列が正しく表示される
- [ ] データ型列が追加される
- [ ] リンターエラーがない

### Phase 2
- [ ] acceptance-record-detail.tsxが更新される
- [ ] タブが5つに増える
- [ ] 旧コンポーネントが削除される
- [ ] ビルドエラーがない

### Phase 3
- [ ] データ型に応じた表示が実装される
- [ ] すべてのテストがパスする

---

## 11. 実装メモ

### データ型列の実装

**文字列**:
```tsx
<Badge className="bg-gray-100 text-gray-700">文字列</Badge>
```

**数値**:
```tsx
<Badge className="bg-blue-100 text-blue-700">数値</Badge>
```

**日付**:
```tsx
<Badge className="bg-purple-100 text-purple-700">日付</Badge>
```

**真偽値**:
```tsx
<Badge className="bg-green-100 text-green-700">真偽値</Badge>
```

---

## 12. 参考資料

- `docs/01_requirements/additional-requirements-specification.md` (更新済み)
  - REQ-UI-002-1: 基本情報・標準受入れ検査情報（275-297行）
  - REQ-UI-002-2: 検査結果（346-367行）
  
- `docs/02_plans/ui-table-format-test-report.md`
  - 現在の実装のテスト結果
  - 修正が必要な箇所の特定

---

## 13. 進捗管理

### タスク一覧
- [ ] Task 1-1: 基本情報表コンポーネント作成
- [ ] Task 1-2: 標準受入れ検査情報表コンポーネント作成
- [ ] Task 1-3: 検査結果表コンポーネント作成
- [ ] Task 2-1: メイン画面統合
- [ ] Task 2-2: 旧コンポーネント削除
- [ ] Task 3-1: データ型実装
- [ ] テスト実施
- [ ] ドキュメント更新

---

**ステータス**: 🚀 実装準備完了
