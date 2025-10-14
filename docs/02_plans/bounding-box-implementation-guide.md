# バウンディングボックス実装ガイド

## はじめに

このドキュメントは、バウンディングボックス機能の実装を段階的に進めるための実践的なガイドです。

計画書（`bounding-box-implementation-plan.md`）と併せてご参照ください。

---

## 前提条件

### 必要な環境
- Node.js 18以上
- Next.js プロジェクト（既存）
- Supabase データベース
- Gemini API キー

### 必要な知識
- TypeScript
- React / Next.js
- Gemini API の基本
- OCR処理の基礎

---

## フェーズ1: 技術検証

### ステップ1: 検証スクリプトの準備

技術検証用スクリプトを実行します。

```bash
# 環境変数の設定
export GEMINI_API_KEY="your-gemini-api-key"

# テスト画像の準備
# public/検査成績表.png に検査成績表のサンプル画像を配置

# スクリプト実行
npx tsx lib/ai/test-bounding-box.ts
```

### ステップ2: 検証結果の確認

スクリプト出力を確認し、以下を判断します：

#### ✅ 成功パターン
- Gemini APIがバウンディングボックス座標を返す
- 座標が0.0～1.0の範囲内
- 各フィールドに対して妥当な位置座標

**判定**: プロンプトエンジニアリングアプローチを採用

#### ❌ 失敗パターン
- 座標が含まれない
- 座標が不正確（ランダムな値）
- 常に同じ座標を返す

**判定**: 代替アプローチ（Cloud Vision API併用）を検討

### ステップ3: アプローチの決定

検証結果に基づき、以下のいずれかを選択：

**アプローチA: プロンプトエンジニアリング（推奨）**
- Gemini APIにプロンプトで位置座標を要求
- 追加のAPI不要
- コスト効率が良い

**アプローチB: Cloud Vision API併用**
- Cloud Vision APIでOCR + 座標取得
- Gemini APIで構造化
- より正確だが、コスト増加

---

## フェーズ2: バックエンド実装

### ステップ1: 型定義の追加

**ファイル**: `lib/types/ocr.ts`

```typescript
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
  field_name: string;           // フィールド名
  field_value: string | number; // 抽出された値
  bounding_box: BoundingBox;    // 位置座標
  page_number?: number;         // ページ番号（PDFの場合）
}

/**
 * OCR結果に位置情報を追加
 */
export interface OCRResultWithBoundingBoxes extends OCRResult {
  bounding_boxes?: FieldBoundingBox[];
}
```

**確認コマンド**:
```bash
# 型定義の構文チェック
npx tsc --noEmit lib/types/ocr.ts
```

### ステップ2: プロンプト拡張

**ファイル**: `lib/ai/gemini-client.ts`

既存の `getFastExtractionPrompt` 関数を拡張します。

```typescript
function getFastExtractionPromptWithBoundingBox(fileType: FileType): string {
  const basePrompt = getFastExtractionPrompt(fileType);
  
  return `
${basePrompt}

## 追加要件: バウンディングボックス情報

抽出した各フィールドについて、画像上の位置座標を正規化座標（0.0～1.0）で返してください。

出力JSON形式に以下を追加：

{
  "data": {
    // 既存のフィールド
  },
  "bounding_boxes": [
    {
      "field_name": "フィールド名",
      "field_value": "抽出値",
      "bounding_box": {
        "x": 0.0～1.0,
        "y": 0.0～1.0,
        "width": 0.0～1.0,
        "height": 0.0～1.0
      }
    }
  ]
}
`;
}
```

### ステップ3: OCR処理関数の拡張

**ファイル**: `lib/ai/gemini-client.ts`

新しい関数を追加：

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
  const startTime = Date.now();
  
  try {
    // 画像データ準備
    const imagePart = {
      inlineData: {
        data: fileBuffer.toString('base64'),
        mimeType: mimeType,
      },
    };

    // バウンディングボックス要求を含むプロンプト
    const prompt = getFastExtractionPromptWithBoundingBox(fileType);

    console.log('バウンディングボックス付きOCR処理開始:', fileName);
    
    // Gemini API呼び出し
    const result = await fastModel.generateContent([prompt, imagePart]);
    const response = await result.response;
    const structuredResponse = response.text();
    
    const processingTime = Date.now() - startTime;
    console.log('OCR処理完了:', processingTime, 'ms');

    // JSONパース
    let cleanResponse = structuredResponse;
    cleanResponse = cleanResponse.replace(/```json\s*/g, '');
    cleanResponse = cleanResponse.replace(/```\s*$/g, '');
    cleanResponse = cleanResponse.trim();
    
    // JSON抽出
    const jsonStart = cleanResponse.indexOf('{');
    const jsonEnd = cleanResponse.lastIndexOf('}');
    if (jsonStart >= 0 && jsonEnd >= 0) {
      cleanResponse = cleanResponse.substring(jsonStart, jsonEnd + 1);
    }
    
    const parsed = JSON.parse(cleanResponse);
    
    // データとバウンディングボックスを分離
    const structuredData: StructuredData = {
      ...parsed.data,
      confidence_score: parsed.data.confidence_score || 0.7,
      extraction_timestamp: new Date().toISOString(),
    };
    
    const boundingBoxes: FieldBoundingBox[] = parsed.bounding_boxes || [];
    
    console.log('抽出完了:', {
      fields: Object.keys(structuredData).length,
      boundingBoxes: boundingBoxes.length
    });
    
    return {
      structuredData,
      boundingBoxes
    };

  } catch (error) {
    console.error('バウンディングボックス付きOCR処理エラー:', error);
    
    // フォールバック: 既存の関数を使用（バウンディングボックスなし）
    const structuredData = await extractStructuredDataDirectly(
      fileBuffer,
      mimeType,
      fileName,
      fileType
    );
    
    return {
      structuredData,
      boundingBoxes: []
    };
  }
}
```

### ステップ4: API エンドポイントの拡張

**ファイル**: `app/api/ocr/extract/route.ts`

POST関数を更新：

```typescript
export async function POST(request: NextRequest) {
  try {
    // 既存の認証・ファイル取得処理...
    
    // バウンディングボックス付きOCR処理
    const { structuredData, boundingBoxes } = await extractStructuredDataWithBoundingBoxes(
      buffer,
      mimeType,
      fileData.filename,
      finalFileType as FileType
    );
    
    console.log('バウンディングボックス数:', boundingBoxes.length);

    // データベースに保存
    const updateData: any = {
      ocr_extracted_data: structuredData as any,
      ocr_bounding_boxes: boundingBoxes, // 新規フィールド
      ocr_confidence_score: structuredData.confidence_score,
      ocr_processing_status: 'completed',
      updated_at: new Date().toISOString(),
    };

    const { error: saveError } = await supabase
      .from('uploaded_files')
      .update(updateData)
      .eq('id', fileData.id);

    if (saveError) {
      console.error('保存エラー:', saveError);
      // エラーハンドリング...
    }

    // レスポンス
    const result = {
      file_id: fileData.id,
      filename: fileData.filename,
      file_type: finalFileType,
      ocr_result: {
        extractedText: 'Processed with bounding boxes',
        confidence: structuredData.confidence_score,
        processing_time: 0,
      },
      structured_data: structuredData,
      bounding_boxes: boundingBoxes, // 追加
      processing_status: 'success',
    };

    return NextResponse.json(result, { status: 200 });

  } catch (error) {
    // エラーハンドリング...
  }
}
```

### ステップ5: データベースマイグレーション

**新規ファイル**: `supabase/migrations/YYYYMMDDHHMMSS_add_bounding_boxes.sql`

```sql
-- バウンディングボックス情報を保存するカラムを追加
ALTER TABLE uploaded_files 
ADD COLUMN IF NOT EXISTS ocr_bounding_boxes JSONB;

-- インデックス追加（検索高速化）
CREATE INDEX IF NOT EXISTS idx_uploaded_files_bounding_boxes 
ON uploaded_files USING GIN (ocr_bounding_boxes);

-- コメント追加
COMMENT ON COLUMN uploaded_files.ocr_bounding_boxes IS 
'OCR抽出データのバウンディングボックス情報（正規化座標）';
```

**実行**:
```bash
# ローカル環境で実行
supabase db push

# または
supabase migration up
```

### ステップ6: テスト

```bash
# APIテスト
curl -X POST http://localhost:3000/api/ocr/extract \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"file_id": "test-file-id"}'

# レスポンスにbounding_boxesが含まれることを確認
```

---

## フェーズ3: フロントエンド実装

### ステップ1: バウンディングボックスコンポーネント作成

**新規ファイル**: `components/ocr/bounding-box-overlay.tsx`

```typescript
'use client';

import React from 'react';
import { BoundingBox, FieldBoundingBox } from '@/lib/types/ocr';

interface BoundingBoxOverlayProps {
  imageUrl: string;
  boundingBoxes: FieldBoundingBox[];
  selectedField?: string;
  onFieldSelect?: (fieldName: string) => void;
}

export function BoundingBoxOverlay({
  imageUrl,
  boundingBoxes,
  selectedField,
  onFieldSelect
}: BoundingBoxOverlayProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [imageDimensions, setImageDimensions] = React.useState({ width: 0, height: 0 });

  // 画像読み込み完了時にサイズ取得
  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    setImageDimensions({
      width: img.naturalWidth,
      height: img.naturalHeight
    });
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      {/* 文書画像 */}
      <img 
        src={imageUrl} 
        alt="OCR対象文書" 
        className="max-w-full h-auto"
        onLoad={handleImageLoad}
      />
      
      {/* バウンディングボックスレイヤー */}
      <div className="absolute inset-0 pointer-events-none">
        {boundingBoxes.map((item, index) => {
          const { x, y, width, height } = item.bounding_box;
          const isSelected = item.field_name === selectedField;
          
          return (
            <div
              key={`${item.field_name}-${index}`}
              className={`
                absolute border-2 transition-all pointer-events-auto cursor-pointer
                ${isSelected 
                  ? 'border-blue-500 bg-blue-500/20 z-10' 
                  : 'border-green-500 bg-green-500/10 hover:bg-green-500/20'
                }
              `}
              style={{
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                width: `${width * 100}%`,
                height: `${height * 100}%`,
              }}
              onClick={() => onFieldSelect?.(item.field_name)}
              title={`${item.field_name}: ${item.field_value}`}
            >
              {/* フィールドラベル */}
              <div className={`
                absolute -top-6 left-0 
                bg-black/70 text-white text-xs px-2 py-1 rounded 
                whitespace-nowrap pointer-events-none
                ${isSelected ? 'bg-blue-600/90' : ''}
              `}>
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

### ステップ2: 既存コンポーネントへの統合

**ファイル**: `components/ocr/ocr-result-editor.tsx`

```typescript
import { BoundingBoxOverlay } from './bounding-box-overlay';
import { useState } from 'react';

export function OCRResultEditor({ fileId, ocrResult }: Props) {
  const [selectedField, setSelectedField] = useState<string>();
  
  // バウンディングボックスの取得
  const boundingBoxes = ocrResult.bounding_boxes || [];
  
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 左側: 文書プレビュー + バウンディングボックス */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">文書プレビュー</h3>
        
        {boundingBoxes.length > 0 ? (
          <div className="border rounded-lg overflow-hidden">
            <BoundingBoxOverlay
              imageUrl={documentUrl}
              boundingBoxes={boundingBoxes}
              selectedField={selectedField}
              onFieldSelect={setSelectedField}
            />
          </div>
        ) : (
          <div className="border rounded-lg p-4 text-center text-gray-500">
            バウンディングボックス情報がありません
          </div>
        )}
      </div>
      
      {/* 右側: データ編集フォーム */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">抽出データ</h3>
        
        {/* 既存のフォームフィールド */}
        {/* selectedFieldに応じてハイライト表示 */}
        <div 
          className={`
            ${selectedField === 'product_grade' ? 'ring-2 ring-blue-500' : ''}
          `}
          onClick={() => setSelectedField('product_grade')}
        >
          {/* 製品グレードフィールド */}
        </div>
        
        {/* 他のフィールドも同様に実装 */}
      </div>
    </div>
  );
}
```

### ステップ3: スタイリングの調整

**ファイル**: `app/globals.css`

```css
/* バウンディングボックスのアニメーション */
@keyframes pulse-border {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.bounding-box-selected {
  animation: pulse-border 2s ease-in-out infinite;
}

/* バウンディングボックスのホバー効果 */
.bounding-box-hover {
  transition: all 0.2s ease-in-out;
}

.bounding-box-hover:hover {
  transform: scale(1.02);
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}
```

### ステップ4: テスト

```bash
# 開発サーバー起動
npm run dev

# ブラウザで確認
# 1. OCR処理を実行
# 2. 結果画面でバウンディングボックスが表示されることを確認
# 3. クリックで選択、ホバーで強調表示を確認
```

---

## フェーズ4: 統合テスト・最適化

### チェックリスト

#### 機能テスト
- [ ] 全ファイルタイプでバウンディングボックスが表示される
- [ ] 座標精度が±5%以内
- [ ] クリック・ホバーの動作が正常
- [ ] レスポンシブ表示が適切

#### パフォーマンステスト
- [ ] OCR処理時間の増加が20%以内
- [ ] APIレスポンスサイズが500KB以内
- [ ] フロントエンドの描画が60fps維持

#### 品質テスト
- [ ] 既存テストが全てパス
- [ ] エラーハンドリングが適切
- [ ] ログ出力が適切

---

## トラブルシューティング

### 問題1: バウンディングボックスが表示されない

**原因**:
- APIレスポンスにbounding_boxesが含まれていない
- 座標値が不正

**対策**:
1. ネットワークタブでAPIレスポンスを確認
2. 座標値が0.0～1.0の範囲内か確認
3. バックエンドのログを確認

### 問題2: 座標がずれる

**原因**:
- 画像サイズの取得が不正確
- 座標計算のミス

**対策**:
1. 画像の`naturalWidth`/`naturalHeight`を使用
2. パーセンテージ計算を再確認
3. ブラウザの開発者ツールで要素の位置を確認

### 問題3: パフォーマンス劣化

**原因**:
- バウンディングボックスの数が多すぎる
- 再レンダリングが頻繁

**対策**:
1. `React.memo`でコンポーネントをメモ化
2. バウンディングボックスの数を制限
3. 仮想スクロールの導入

---

## まとめ

このガイドに従って実装を進めることで、バウンディングボックス機能を段階的に追加できます。

各フェーズで動作確認を行い、問題があれば早期に対応してください。

---

**ドキュメントバージョン**: 1.0  
**作成日**: 2025-10-14  
**最終更新**: 2025-10-14

