# バウンディングボックス機能の現状

## 問題の原因

添付いただいた画面は **検査記録と連携したOCR処理** の結果画面です。
この処理は `/api/ocr/extract-v2` APIを使用していますが、このAPIは **まだバウンディングボックスに対応していません**。

## 実装状況

### ✅ 実装完了（バウンディングボックス表示される）

| API | 使用される場面 | 状態 |
|-----|--------------|------|
| `/api/ocr/extract` | 通常のOCR処理（検査記録と連携しない） | ✅ バウンディングボックス対応済み |

### ❌ 未実装（バウンディングボックス表示されない）

| API | 使用される場面 | 状態 |
|-----|--------------|------|
| `/api/ocr/extract-v2` | 検査記録と連携したOCR処理 | ❌ バウンディングボックス未対応 |

## 2つのOCR処理の違い

### 1. 通常のOCR処理（✅ バウンディングボックス対応済み）

**使用場面**:
- ファイルを単独でアップロードしてOCR処理
- 検査記録と紐づけない

**使用API**: `/api/ocr/extract`
**使用関数**: `extractStructuredDataWithBoundingBoxes`

**結果**: バウンディングボックスが表示される ✅

---

### 2. 検査記録連携OCR処理（❌ バウンディングボックス未対応）

**使用場面**:
- 検査記録を作成してからOCR処理
- マスタデータと紐づけて処理
- **添付画像の処理はこちら**

**使用API**: `/api/ocr/extract-v2`
**使用関数**: `extractWithInspectionRecord` → `extractInspectionReportDataV2`

**結果**: バウンディングボックスが表示されない ❌

## 対策方法

### 方法1: 通常のOCR処理を使用（即座に確認可能）

1. 検査記録と連携せずに、ファイルを単独でアップロード
2. OCR処理を実行
3. 結果確認 → **バウンディングボックスが表示される！**

### 方法2: `/api/ocr/extract-v2` をバウンディングボックス対応に修正（要実装）

**必要な作業**:

1. **`InspectionReportDataV2` 型定義を拡張**
   ```typescript
   export interface InspectionReportDataV2 {
     // 既存フィールド...
     
     // 追加: バウンディングボックス情報
     bounding_boxes?: FieldBoundingBox[];
   }
   ```

2. **`extractInspectionReportDataV2` 関数を修正**
   - プロンプトにバウンディングボックス要求を追加
   - レスポンスからバウンディングボックスを抽出

3. **`/api/ocr/extract-v2` のレスポンスを修正**
   ```typescript
   results.push({
     file_id: fileId,
     filename: file.filename,
     ocr_result: ocrResult,
     bounding_boxes: ocrResult.bounding_boxes || [], // 実際のデータを返す
     status: 'success'
   });
   ```

4. **フロントエンド側は修正不要**
   - すでに `ocr-result-modal.tsx` はバウンディングボックス対応済み
   - すでに `ocr-transfer-panel-fixed.tsx` はバウンディングボックスを渡すよう修正済み

## 暫定対応（実施済み）

`/api/ocr/extract-v2` は現在、空の `bounding_boxes: []` を返すように修正しました。

**結果**:
- エラーは発生しない
- 画面に「バウンディングボックス情報がありません」と表示される

## 確認方法

### 通常のOCR処理でバウンディングボックスを確認

1. **新しい検査成績表をアップロード**
   - 検査記録画面ではなく、ファイル管理画面から直接アップロード
   - または OCR処理画面から直接アップロード

2. **OCR処理を実行**

3. **結果確認**
   - 原本画像にバウンディングボックスが表示される！
   - 凡例も表示される

### 検査記録連携OCR処理の場合

現状では、検査記録画面からのOCR処理では **バウンディングボックスは表示されません**。

完全対応するには、上記「方法2」の実装が必要です。

## 次のステップ

### 優先度1: 通常のOCR処理で確認
- `/api/ocr/extract` を使用
- **今すぐ確認可能**

### 優先度2: 検査記録連携OCR処理の対応
- `extractInspectionReportDataV2` の実装が必要
- 約2-3時間の作業

### 優先度3: データベースマイグレーション
- `supabase/migrations/20251014093056_add_bounding_boxes.sql` の適用
- Supabase Studioで手動実行

---

**まとめ**: 添付画像の処理は検査記録連携OCR処理なので、現時点ではバウンディングボックスが表示されません。通常のOCR処理を使用すれば、今すぐバウンディングボックスを確認できます。


