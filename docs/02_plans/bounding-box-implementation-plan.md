# バウンディングボックス実装計画書

## 1. 概要

OCR実行時に、どこからデータを抽出したのかをバウンディングボックス（境界ボックス）で視覚的に明示する機能を実装します。

### 1.1 目的

- **抽出箇所の可視化**: OCRで抽出したデータの元となる文書上の位置を明確に表示
- **精度検証の効率化**: 抽出データと元文書の対応関係を一目で確認可能
- **ユーザビリティ向上**: データ修正時に参照箇所を即座に特定

### 1.2 スコープ

- Gemini APIから位置座標（bounding box）を取得
- 取得した座標をデータベースに保存
- フロントエンドでバウンディングボックスを描画
- 既存のOCRワークフローへの統合

---

## 2. 現状分析

### 2.1 既存のOCR実装

#### 使用技術
- **AI API**: Google Gemini 2.0 Flash Exp
- **実装ファイル**:
  - `lib/ai/gemini-client.ts` - メインOCRクライアント
  - `lib/ai/inspection-report-ocr-v2.ts` - 動的プロンプト対応版
  - `app/api/ocr/extract/route.ts` - OCR APIエンドポイント

#### 処理フロー
1. ファイル（PDF/画像）をBufferとして読み込み
2. Base64エンコードしてGemini APIに送信
3. プロンプトでJSON形式のデータ抽出を指示
4. レスポンスをパースして構造化データを取得
5. データベースに保存

#### 現在の制約
- **位置座標が取得されていない**: レスポンスにテキストのみ含まれる
- **視覚的なフィードバックなし**: どこから抽出したか不明
- **検証作業の困難**: 抽出ミスの原因特定に時間がかかる

### 2.2 対象ファイルタイプ

| ファイルタイプ | 説明 | 主要抽出項目 |
|---|---|---|
| `inspection_report` | 検査成績表 | 製品グレード、容器番号、寸法測定値、検査結果 |
| `mill_sheet_list` | ミルシート一覧 | 製品グレード、部品名、製造番号 |
| `material_inspection_report` | 材料検査成績表 | 作業番号、材質規格、部品情報 |

---

## 3. 技術調査

### 3.1 Gemini API の Bounding Box 機能

#### 3.1.1 Grounding API

Gemini APIには **Grounding** 機能があり、抽出したテキストの位置座標を取得できる可能性があります。

**調査項目**:
- [ ] Gemini 2.0 Flash Exp でのgrounding対応状況
- [ ] APIレスポンスでの位置座標フォーマット
- [ ] bounding box座標系（正規化座標 or ピクセル座標）
- [ ] 複数オブジェクト検出の対応

#### 3.1.2 代替アプローチ

Gemini APIで直接bounding boxが取得できない場合：

**オプション1: プロンプトエンジニアリング**
```
「抽出した各データについて、文書上の位置座標（左上x, 左上y, 右下x, 右下y）をパーセンテージで返してください」
```

**オプション2: Google Cloud Vision API併用**
- OCR処理をCloud Vision APIで実行
- `boundingPoly`プロパティから座標取得
- 構造化はGeminiで処理

**オプション3: 段階的実装**
1. まずフィールドレベルで位置情報を取得（粗い粒度）
2. 後に詳細な文字レベルの座標を取得（細かい粒度）

### 3.2 座標系の定義

#### 推奨座標系: 正規化座標（0.0～1.0）

```typescript
interface BoundingBox {
  x: number;      // 左上X座標（0.0～1.0）
  y: number;      // 左上Y座標（0.0～1.0）
  width: number;  // 幅（0.0～1.0）
  height: number; // 高さ（0.0～1.0）
}
```

**利点**:
- 画像サイズに依存しない
- 表示時にスケール変換が容易
- データベース保存が軽量

**座標計算例**:
```
実際の描画位置:
  left = viewerWidth * box.x
  top = viewerHeight * box.y
  width = viewerWidth * box.width
  height = viewerHeight * box.height
```

---

## 4. 設計

### 4.1 データモデル

#### 4.1.1 型定義（新規追加）

```typescript
// lib/types/ocr.ts に追加

/**
 * バウンディングボックス座標（正規化座標: 0.0～1.0）
 */
export interface BoundingBox {
  x: number;      // 左上X座標
  y: number;      // 左上Y座標
  width: number;  // 幅
  height: number; // 高さ
  confidence?: number; // 信頼度（オプション）
}

/**
 * フィールドとバウンディングボックスのマッピング
 */
export interface FieldBoundingBox {
  field_name: string;           // フィールド名（例: "product_grade", "container_no"）
  field_value: string | number; // 抽出された値
  bounding_box: BoundingBox;    // 位置座標
  page_number?: number;         // ページ番号（PDFの場合）
}

/**
 * OCR結果に位置情報を追加
 */
export interface OCRResultWithBoundingBoxes extends OCRResult {
  bounding_boxes?: FieldBoundingBox[]; // フィールドごとの位置情報
}
```

#### 4.1.2 データベーススキーマ拡張

**テーブル: `uploaded_files`**

```sql
-- 既存のocr_extracted_dataカラム（jsonb型）に以下の構造を含める
ALTER TABLE uploaded_files 
ADD COLUMN IF NOT EXISTS ocr_bounding_boxes JSONB;

-- インデックス追加（検索高速化）
CREATE INDEX IF NOT EXISTS idx_uploaded_files_bounding_boxes 
ON uploaded_files USING GIN (ocr_bounding_boxes);
```

**保存データ構造例**:
```json
{
  "bounding_boxes": [
    {
      "field_name": "product_grade",
      "field_value": "NM-810FC",
      "bounding_box": {
        "x": 0.15,
        "y": 0.08,
        "width": 0.12,
        "height": 0.03
      },
      "page_number": 1
    },
    {
      "field_name": "container_serial_no",
      "field_value": "252096-252110",
      "bounding_box": {
        "x": 0.45,
        "y": 0.12,
        "width": 0.18,
        "height": 0.03
      },
      "page_number": 1
    }
  ]
}
```

### 4.2 API設計

#### 4.2.1 Gemini API呼び出しの拡張

**変更ファイル**: `lib/ai/gemini-client.ts`

```typescript
/**
 * バウンディングボックス付きOCR処理
 */
export async function extractStructuredDataWithBoundingBoxes(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  fileType: FileType
): Promise<{
  structuredData: StructuredData;
  boundingBoxes: FieldBoundingBox[];
}> {
  // 画像データ準備
  const imagePart = {
    inlineData: {
      data: fileBuffer.toString('base64'),
      mimeType: mimeType,
    },
  };

  // プロンプトに位置情報要求を追加
  const prompt = getPromptWithBoundingBoxRequest(fileType);

  // Gemini API呼び出し
  const result = await model.generateContent([prompt, imagePart]);
  const response = await result.response;
  
  // JSONレスポンスをパース
  const parsed = JSON.parse(cleanResponse(response.text()));
  
  return {
    structuredData: parsed.data,
    boundingBoxes: parsed.bounding_boxes || []
  };
}
```

#### 4.2.2 プロンプト拡張

**変更ファイル**: `lib/ai/gemini-client.ts`

```typescript
function getPromptWithBoundingBoxRequest(fileType: FileType): string {
  return `
あなたは検査成績表の専門OCRシステムです。

## 指示

1. 以下の情報を抽出してください：
   - [既存の抽出項目リスト]

2. **重要**: 抽出した各フィールドについて、文書上の位置座標を正規化座標（0.0～1.0）で返してください。

## 出力形式

{
  "data": {
    "product_grade": "NM-810FC",
    "container_serial_no": "252096-252110",
    ...
  },
  "bounding_boxes": [
    {
      "field_name": "product_grade",
      "field_value": "NM-810FC",
      "bounding_box": {
        "x": 0.15,
        "y": 0.08,
        "width": 0.12,
        "height": 0.03
      }
    },
    ...
  ]
}

**座標の定義**:
- x: 左上隅のX座標（文書幅に対する比率、0.0～1.0）
- y: 左上隅のY座標（文書高さに対する比率、0.0～1.0）
- width: ボックスの幅（文書幅に対する比率、0.0～1.0）
- height: ボックスの高さ（文書高さに対する比率、0.0～1.0）
`;
}
```

### 4.3 フロントエンド設計

#### 4.3.1 バウンディングボックス描画コンポーネント

**新規ファイル**: `components/ocr/bounding-box-overlay.tsx`

```typescript
'use client';

import React from 'react';
import { BoundingBox, FieldBoundingBox } from '@/lib/types/ocr';

interface BoundingBoxOverlayProps {
  imageUrl: string;                        // 文書画像URL
  boundingBoxes: FieldBoundingBox[];       // 位置情報配列
  selectedField?: string;                  // 選択中のフィールド
  onFieldSelect?: (fieldName: string) => void; // フィールド選択コールバック
}

export function BoundingBoxOverlay({
  imageUrl,
  boundingBoxes,
  selectedField,
  onFieldSelect
}: BoundingBoxOverlayProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = React.useState({ width: 0, height: 0 });

  // 画像サイズ取得
  React.useEffect(() => {
    if (containerRef.current) {
      const { width, height } = containerRef.current.getBoundingClientRect();
      setDimensions({ width, height });
    }
  }, [imageUrl]);

  return (
    <div ref={containerRef} className="relative">
      {/* 文書画像 */}
      <img src={imageUrl} alt="OCR対象文書" className="w-full h-auto" />
      
      {/* バウンディングボックスレイヤー */}
      <div className="absolute inset-0 pointer-events-none">
        {boundingBoxes.map((item, index) => {
          const { x, y, width, height } = item.bounding_box;
          const isSelected = item.field_name === selectedField;
          
          return (
            <div
              key={`${item.field_name}-${index}`}
              className={`absolute border-2 transition-all pointer-events-auto cursor-pointer ${
                isSelected
                  ? 'border-blue-500 bg-blue-500/20'
                  : 'border-green-500 bg-green-500/10 hover:bg-green-500/20'
              }`}
              style={{
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                width: `${width * 100}%`,
                height: `${height * 100}%`,
              }}
              onClick={() => onFieldSelect?.(item.field_name)}
            >
              {/* フィールドラベル */}
              <div className="absolute -top-6 left-0 bg-black/70 text-white text-xs px-2 py-1 rounded whitespace-nowrap">
                {item.field_name}: {item.field_value}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

#### 4.3.2 既存コンポーネントへの統合

**変更ファイル**: `components/ocr/ocr-result-editor.tsx`

```typescript
import { BoundingBoxOverlay } from './bounding-box-overlay';

// 既存のOCR結果エディタに追加
export function OCRResultEditor({ fileId, ocrResult }: Props) {
  const [selectedField, setSelectedField] = useState<string>();
  
  return (
    <div className="grid grid-cols-2 gap-4">
      {/* 左側: 文書プレビュー + バウンディングボックス */}
      <div>
        <BoundingBoxOverlay
          imageUrl={documentUrl}
          boundingBoxes={ocrResult.bounding_boxes || []}
          selectedField={selectedField}
          onFieldSelect={setSelectedField}
        />
      </div>
      
      {/* 右側: データ編集フォーム */}
      <div>
        {/* 既存の編集フォーム */}
        {/* selectedFieldに応じてハイライト表示 */}
      </div>
    </div>
  );
}
```

---

## 5. 実装計画

### 5.1 フェーズ1: 技術検証（2日）

#### 目標
- Gemini APIでbounding box取得が可能か検証
- 最適なアプローチを決定

#### タスク
1. **Gemini API調査**
   - [ ] 公式ドキュメント確認
   - [ ] サンプルコード作成
   - [ ] 位置座標の取得可否を検証

2. **プロトタイプ作成**
   - [ ] 簡易テストスクリプト作成（`lib/ai/test-bounding-box.ts`）
   - [ ] 検査成績表サンプルで実験
   - [ ] 座標精度の確認

3. **結果レポート作成**
   - [ ] 技術検証結果をドキュメント化
   - [ ] 採用アプローチの決定

### 5.2 フェーズ2: バックエンド実装（3日）

#### 目標
- OCR処理にbounding box取得を統合
- データベース保存機能の実装

#### タスク
1. **型定義の追加**
   - [ ] `lib/types/ocr.ts`に型追加
   - [ ] 既存型との整合性確認

2. **Gemini API呼び出し拡張**
   - [ ] `extractStructuredDataWithBoundingBoxes`関数実装
   - [ ] プロンプトにbounding box要求を追加
   - [ ] レスポンスパース処理の実装

3. **データベーススキーマ拡張**
   - [ ] マイグレーションファイル作成
   - [ ] `ocr_bounding_boxes`カラム追加
   - [ ] インデックス設定

4. **API エンドポイント拡張**
   - [ ] `app/api/ocr/extract/route.ts`の更新
   - [ ] bounding box保存処理の追加
   - [ ] エラーハンドリング強化

5. **テスト**
   - [ ] 単体テスト作成
   - [ ] 各ファイルタイプでの動作確認

### 5.3 フェーズ3: フロントエンド実装（4日）

#### 目標
- バウンディングボックスの可視化
- ユーザビリティの向上

#### タスク
1. **コンポーネント作成**
   - [ ] `BoundingBoxOverlay`コンポーネント実装
   - [ ] レスポンシブ対応
   - [ ] アクセシビリティ対応

2. **既存コンポーネントへの統合**
   - [ ] `ocr-result-editor.tsx`の拡張
   - [ ] `ocr-preview-editor.tsx`の拡張
   - [ ] `inspection-record-viewer-v2.tsx`への追加

3. **インタラクション実装**
   - [ ] バウンディングボックスのホバー効果
   - [ ] クリックでフィールド選択
   - [ ] 選択フィールドの同期

4. **スタイリング**
   - [ ] Tailwind CSS クラス定義
   - [ ] 色分け（フィールドタイプ別）
   - [ ] アニメーション追加

5. **テスト**
   - [ ] ブラウザ互換性確認
   - [ ] レスポンシブ表示確認
   - [ ] ユーザビリティテスト

### 5.4 フェーズ4: 統合テスト・最適化（2日）

#### 目標
- エンドツーエンドでの動作確認
- パフォーマンス最適化

#### タスク
1. **統合テスト**
   - [ ] 全ファイルタイプでのOCR実行
   - [ ] bounding box表示確認
   - [ ] エラーケースのテスト

2. **パフォーマンス最適化**
   - [ ] API レスポンスサイズの確認
   - [ ] 描画パフォーマンスの測定
   - [ ] 必要に応じて最適化

3. **ドキュメント整備**
   - [ ] 実装仕様書の更新
   - [ ] API ドキュメントの更新
   - [ ] ユーザーマニュアルの作成

4. **本番デプロイ準備**
   - [ ] 環境変数の確認
   - [ ] データベースマイグレーション準備
   - [ ] ロールバック手順の準備

---

## 6. リスクと対策

### 6.1 技術リスク

| リスク | 影響度 | 対策 |
|---|---|---|
| Gemini APIでbounding box取得不可 | 高 | Cloud Vision API併用に切り替え |
| 座標精度が低い | 中 | フィールドレベルの粗い粒度から開始 |
| APIレスポンスサイズの増加 | 中 | データ圧縮、キャッシュ戦略の導入 |
| 複数ページPDFでの座標ずれ | 中 | ページ番号をメタデータに含める |

### 6.2 スケジュールリスク

| リスク | 影響度 | 対策 |
|---|---|---|
| 技術検証に予想以上の時間 | 高 | フェーズ1の期限を厳守、代替案を早期決定 |
| 既存機能への影響 | 中 | 機能フラグで段階的リリース |
| テストケース不足 | 低 | テストシナリオを事前に定義 |

### 6.3 品質リスク

| リスク | 影響度 | 対策 |
|---|---|---|
| 既存OCRの精度低下 | 高 | A/Bテスト、ロールバック可能な設計 |
| UI/UXの複雑化 | 中 | ユーザーテストの実施 |
| パフォーマンス劣化 | 中 | 負荷テストの実施 |

---

## 7. 成功基準

### 7.1 機能要件

- [ ] 全てのファイルタイプでbounding box取得が可能
- [ ] 座標精度: 抽出フィールドの位置を±5%以内で特定
- [ ] フロントエンドでbounding boxが正しく描画される
- [ ] 既存のOCRワークフローに影響なく動作

### 7.2 性能要件

- [ ] OCR処理時間の増加: 20%以内
- [ ] API レスポンスサイズ: 500KB以内
- [ ] フロントエンド描画: 60fps維持

### 7.3 品質要件

- [ ] 既存テストが全てパス
- [ ] 新規機能のテストカバレッジ: 80%以上
- [ ] エラーハンドリングが適切に実装

---

## 8. マイルストーン

| フェーズ | 期間 | 完了日 | 主要成果物 |
|---|---|---|---|
| フェーズ1: 技術検証 | 2日 | D+2 | 技術検証レポート |
| フェーズ2: バックエンド実装 | 3日 | D+5 | API実装完了 |
| フェーズ3: フロントエンド実装 | 4日 | D+9 | UI実装完了 |
| フェーズ4: 統合テスト | 2日 | D+11 | 本番デプロイ可能 |

**総所要期間**: 11営業日

---

## 9. 次のアクション

### 9.1 即座に実施

1. **技術調査開始**
   - [ ] Gemini API公式ドキュメント確認
   - [ ] grounding機能の調査
   - [ ] サンプルコード作成

2. **環境準備**
   - [ ] 開発ブランチ作成: `feature/bounding-box-implementation`
   - [ ] テスト用サンプルファイル準備

### 9.2 承認待ち

- [ ] 本計画書のレビュー・承認
- [ ] リソース配分の確認
- [ ] スケジュールの最終調整

---

## 10. 参考資料

### 10.1 Gemini API ドキュメント
- [Gemini API Overview](https://ai.google.dev/docs)
- [Vision capabilities](https://ai.google.dev/docs/vision)
- [Grounding with Google Search](https://ai.google.dev/docs/grounding)

### 10.2 関連実装
- `lib/ai/gemini-client.ts` - 既存OCR実装
- `lib/types/ocr.ts` - OCR型定義
- `components/ocr/` - OCR関連コンポーネント

### 10.3 類似事例
- Google Cloud Vision API bounding poly
- AWS Textract geometry
- Azure Form Recognizer bounding box

---

**計画書バージョン**: 1.0  
**作成日**: 2025-10-14  
**最終更新**: 2025-10-14  
**作成者**: AI Assistant  
**承認者**: [未承認]

