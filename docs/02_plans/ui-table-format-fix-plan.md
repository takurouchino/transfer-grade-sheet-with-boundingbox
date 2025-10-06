# UI表形式変更 修正計画書

**作成日**: 2025年10月6日  
**バージョン**: 1.0  
**ステータス**: 実装中

---

## 1. 目的

受入検査記録表のUIを要件定義書（additional-requirements-specification.md）に記載された表形式に変更する。

**変更前**: フォーム形式（Input/Textareaベース）  
**変更後**: EXCELライクな表形式（テーブルベース）

---

## 2. バックエンドロジックの検証結果

### ✅ 対応済み項目

| 項目 | 状態 | 備考 |
|-----|------|------|
| 動的マスタデータ設計 | ✅ | measurement_locations, appearance_inspection_items |
| OCR動的プロンプト生成 | ✅ | マスタデータに基づいて自動生成 |
| データ保存ロジック | ✅ | dimension_measurement_results, appearance_inspection_results |
| OCR信頼度スコア保存 | ✅ | ocr_confidence カラムに保存 |
| 手動修正フラグ | ✅ | manually_corrected カラムで管理 |
| フィードバック機能 | ✅ | feedback_log カラムで管理 |

### ❌ 修正が必要な項目

| 項目 | 問題 | 修正内容 |
|-----|------|---------|
| Storageバケット名 | 'inspection-files' を参照しているが、実際は 'documents' | バケット名を統一 |
| 行ごとのOCR信頼度判定 | 未実装 | 各容器ごとの信頼度を計算・判定するロジック追加 |
| 表形式UI | 未実装 | EXCELライクな表形式コンポーネント作成 |

---

## 3. 修正計画

### Phase 1: バックエンド修正（必須）

#### タスク 1-1: Storageバケット名の統一
**優先度**: 🔴 最高（OCR処理が動かない）

**対象ファイル**:
- `app/api/ocr/extract-v2/route.ts` (55行目)
- その他のStorageアクセス箇所

**修正内容**:
```typescript
// 修正前
.from('inspection-files')

// 修正後
.from('documents')
```

**所要時間**: 5分  
**テスト**: ファイルアップロード→OCR処理が成功することを確認

---

#### タスク 1-2: 行ごとのOCR信頼度判定ロジック実装
**優先度**: 🟡 高（新機能）

**実装内容**:

1. **型定義の追加** (`lib/types/ocr-confidence.ts`)
```typescript
export interface ContainerOCRConfidence {
  container_no: string;
  overall_confidence: number;  // 0.0～1.0
  dimension_confidence: number;  // 寸法測定の平均信頼度
  appearance_confidence: number;  // 外観検査の平均信頼度
  field_confidences: {
    [field_name: string]: number;  // 各フィールドごとの信頼度
  };
  status: 'high' | 'medium' | 'low';  // 判定結果
  warnings: string[];  // 警告メッセージ
}

// 信頼度判定基準
export const CONFIDENCE_THRESHOLDS = {
  HIGH: 0.8,    // 0.8以上: 高信頼度（緑色）
  MEDIUM: 0.5,  // 0.5～0.8: 中信頼度（黄色）
  LOW: 0.0      // 0.5未満: 低信頼度（赤色）
};
```

2. **信頼度計算関数** (`lib/utils/ocr-confidence-calculator.ts`)
```typescript
export function calculateContainerConfidence(
  containerNo: string,
  dimensionResults: DimensionResult[],
  appearanceResults: AppearanceResult[]
): ContainerOCRConfidence {
  // 寸法測定の平均信頼度
  const dimensionConfidences = dimensionResults
    .map(r => r.ocr_confidence)
    .filter(c => c !== null);
  const dimensionConfidence = average(dimensionConfidences);
  
  // 外観検査の平均信頼度
  const appearanceConfidences = appearanceResults
    .map(r => r.ocr_confidence)
    .filter(c => c !== null);
  const appearanceConfidence = average(appearanceConfidences);
  
  // 総合信頼度
  const overallConfidence = (dimensionConfidence + appearanceConfidence) / 2;
  
  // ステータス判定
  let status: 'high' | 'medium' | 'low';
  if (overallConfidence >= CONFIDENCE_THRESHOLDS.HIGH) {
    status = 'high';
  } else if (overallConfidence >= CONFIDENCE_THRESHOLDS.MEDIUM) {
    status = 'medium';
  } else {
    status = 'low';
  }
  
  // 警告メッセージ生成
  const warnings = [];
  if (status === 'low') {
    warnings.push('OCR信頼度が低いため、手動確認を推奨します');
  }
  if (dimensionConfidence < 0.5) {
    warnings.push('寸法測定値の信頼度が低い');
  }
  if (appearanceConfidence < 0.5) {
    warnings.push('外観検査結果の信頼度が低い');
  }
  
  return {
    container_no: containerNo,
    overall_confidence: overallConfidence,
    dimension_confidence: dimensionConfidence,
    appearance_confidence: appearanceConfidence,
    field_confidences: {},
    status,
    warnings
  };
}
```

3. **API追加** (`app/api/inspection-records/[id]/confidence/route.ts`)
```typescript
// 検査記録の全容器の信頼度を取得
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const recordId = (await params).id;
  
  // dimension_measurement_results から取得
  // appearance_inspection_results から取得
  // 容器ごとに信頼度を計算
  // 結果を返す
}
```

**所要時間**: 30分  
**テスト**: 各容器ごとに信頼度ステータスが表示されることを確認

---

### Phase 2: UI実装（表形式）

#### タスク 2-1: 基本情報検査記録表コンポーネント
**優先度**: 🟢 中

**新規ファイル**: `components/inspection/basic-info-table.tsx`

**表の列構成**:
| 列名 | 幅 | 説明 |
|------|-----|------|
| カテゴリ | 12% | 受入情報、図面情報、検査結果 |
| 項目名 | 18% | グレード、容器番号等 |
| 読取資料 | 12% | 検査成績表、ミルシート等 |
| アクション区分 | 12% | 照合、転記、判定 |
| リファレンス値 | 16% | マスタデータの値 |
| OCR読取結果 | 16% | OCR抽出値 |
| OCR読取精度 | 8% | 0.00～1.00 |
| FB | 6% | フィードバックアイコン |

**色分けロジック**:
- 照合項目で一致: 背景色なし
- 照合項目で不一致: 赤色 (#FEE2E2)
- 判定項目で合格: 緑色 (#D1FAE5)
- 判定項目で不合格: 赤色 (#FEE2E2)
- 転記項目: 色分けなし

**所要時間**: 60分

---

#### タスク 2-2: 寸法測定結果表コンポーネント
**優先度**: 🟢 中

**新規ファイル**: `components/inspection/dimension-results-table.tsx`

**テーブル構造**:
```
| 容器No | 測定A | 測定B | ... | 測定N | 判定 | 信頼度 |
```

**特徴**:
- 列数は動的（measurement_locations の数に応じて）
- 行数は動的（容器数に応じて）
- セルの色分け（範囲内=緑、範囲外=赤）
- 判定列（○/×アイコン）
- 信頼度列（各容器の信頼度ステータス）

**所要時間**: 90分

---

#### タスク 2-3: 外観検査結果表コンポーネント
**優先度**: 🟢 中

**新規ファイル**: `components/inspection/appearance-results-table.tsx`

**テーブル構造**:
```
| 容器No | キズ | 変形 | ... | 項目N | 判定 | 信頼度 |
```

**特徴**:
- 列数は動的（appearance_inspection_items の数に応じて）
- 行数は動的（容器数に応じて）
- セルの色分け（合格=緑、不合格=赤、未検査=グレー）
- 判定列（○/×/△アイコン）
- 信頼度列（各容器の信頼度ステータス）

**所要時間**: 90分

---

#### タスク 2-4: acceptance-record-detail.tsx の統合
**優先度**: 🟢 中

**修正内容**:
- 基本情報セクションを表形式に置き換え
- 寸法測定結果を動的テーブルで表示
- 外観検査結果を動的テーブルで表示
- タブ構成の実装

**レイアウト**:
```
┌─────────────────────────────────────┐
│ ヘッダー（保存、AI審査、PDF出力）    │
├─────────────────────────────────────┤
│ OCR転記機能（上部50%）               │
│ - ファイルアップロード               │
│ - OCR処理実行                       │
│ - プレビュー                        │
├─────────────────────────────────────┤
│ データ表示（下部50%）                │
│ ┌─────────────────────────────────┐ │
│ │ タブ1: 基本情報検査記録表        │ │
│ │ タブ2: 寸法測定結果表            │ │
│ │ タブ3: 外観検査結果表            │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

**所要時間**: 60分

---

## 4. 実装スケジュール

### タイムライン

```
Phase 1: バックエンド修正（45分）
├─ [5分]  Task 1-1: Storageバケット名統一
└─ [40分] Task 1-2: 行ごとOCR信頼度判定

Phase 2: UI実装（4時間）
├─ [60分] Task 2-1: 基本情報検査記録表
├─ [90分] Task 2-2: 寸法測定結果表
├─ [90分] Task 2-3: 外観検査結果表
└─ [60分] Task 2-4: メイン画面統合

合計所要時間: 約5時間
```

---

## 5. テスト計画

### Phase 1 テスト
- [ ] ファイルアップロードが成功する
- [ ] OCR処理が正常に完了する
- [ ] 抽出データがデータベースに保存される
- [ ] 各容器の信頼度が正しく計算される
- [ ] 信頼度ステータス（high/medium/low）が正しく判定される

### Phase 2 テスト
- [ ] 基本情報が表形式で表示される
- [ ] 照合結果が色分け表示される
- [ ] 寸法測定結果が動的列で表示される
- [ ] 測定範囲の判定が正しく色分けされる
- [ ] 外観検査結果が動的列で表示される
- [ ] 合否判定が正しく色分けされる
- [ ] タブ切り替えが動作する
- [ ] OCR信頼度が各行に表示される

---

## 6. リスクと対策

### リスク1: Storageバケット名の不一致
**影響**: OCR処理が失敗する  
**対策**: 全ファイルを検索して修正

### リスク2: 既存データとの互換性
**影響**: 過去のデータが表示されない  
**対策**: データマイグレーション不要（新規データのみ対応）

### リスク3: パフォーマンス
**影響**: 大量データで表示が遅い  
**対策**: 仮想スクロール、ページネーション実装

---

## 7. 完了基準

### Phase 1
- [ ] OCR処理が正常に動作する
- [ ] 全容器の信頼度が計算される
- [ ] データベースに正しく保存される

### Phase 2
- [ ] 基本情報が8列の表で表示される
- [ ] 寸法測定結果が動的テーブルで表示される
- [ ] 外観検査結果が動的テーブルで表示される
- [ ] 色分け表示が正しく動作する
- [ ] OCR信頼度が行ごとに表示される
- [ ] 要件定義書の仕様を満たしている

---

## 8. 実装メモ

### データフロー
```
1. ユーザーがマスタを選択して検査記録作成
   ↓
2. ファイルをアップロード（documents バケット）
   ↓
3. OCR処理実行（extract-v2 API）
   - マスタから測定箇所・外観項目を取得
   - 動的プロンプト生成
   - Gemini API呼び出し
   - 結果をパース
   ↓
4. データ保存
   - dimension_measurement_results: 容器×測定箇所
   - appearance_inspection_results: 容器×検査項目
   - 各レコードにocr_confidenceを保存
   ↓
5. 信頼度計算
   - 各容器ごとに平均信頼度を計算
   - ステータス判定（high/medium/low）
   ↓
6. UI表示
   - 基本情報表: 照合結果を色分け
   - 寸法測定表: 範囲判定を色分け、信頼度表示
   - 外観検査表: 合否判定を色分け、信頼度表示
```

---

## 9. 参考資料

- `docs/01_requirements/additional-requirements-specification.md`
  - REQ-UI-001: メイン画面レイアウト（160-249行）
  - REQ-UI-002: 基本情報検査記録表（252-341行）
  - REQ-UI-003: 寸法測定結果表（344-486行）
  - REQ-UI-004: 外観検査結果表（489-560行）

- `docs/02_plans/current-business-logic-specification.md`
  - マスタデータ構造（86-129行）
  - OCR処理ロジック（301-595行）

---

## 10. 承認

| 項目 | 承認者 | 承認日 |
|-----|--------|--------|
| バックエンド修正計画 | - | - |
| UI実装計画 | - | - |
| テスト計画 | - | - |

---

**ステータス**: 🚀 実装開始
