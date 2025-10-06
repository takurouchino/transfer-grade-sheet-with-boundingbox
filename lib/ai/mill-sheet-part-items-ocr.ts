/**
 * ミルシートから部品情報を抽出するOCRロジック
 * 部品名と部品番号をセットで読み取る
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

export interface MillSheetPartItem {
  part_name: string;              // 部品名（例：SHELL、SHELL FLANGE-A）
  manufacturing_no: string | null; // 製造番号（例：680173、063-19234）
  confidence: number;             // 抽出信頼度（0.0-1.0）
}

export interface MillSheetPartItemsData {
  parts: MillSheetPartItem[];
  product_grade: string | null; // グレード情報も抽出
  extraction_timestamp: string;
  confidence: number;
}

/**
 * ミルシートから部品情報（部品名・部品番号）を抽出
 */
export async function extractMillSheetPartItems(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<MillSheetPartItemsData> {
  const startTime = Date.now();
  
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    // ファイル形式の確認
    if (!['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'].includes(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }

    // Gemini Vision APIに送信するためのデータ準備
    const imagePart = {
      inlineData: {
        data: fileBuffer.toString('base64'),
        mimeType: mimeType,
      },
    };

    // ミルシート専用の部品情報抽出プロンプト（改善版）
    const ocrPrompt = `
あなたはミルシート（材料証明書）の専門OCRシステムです。このミルシートから、部品情報を正確に抽出してください。

## 最重要抽出項目：

### 1. 製品グレード（必須・照合項目）
- 材質規格（例: NM-810FC, A5052TD-H32, SUS304, SS400）
- プレート種別、規格番号
- 「グレード」「規格」「Product」「材質」欄から抽出
- **必ず抽出してください**

### 2. 部品情報（必須・部品名と製造番号を対で抽出）

**各部品について、部品名と製造番号を必ず対で抽出してください：**

**対象部品と表記ゆれ：**
- **SHELL** / "シェル" / "shell" → 部品名: "SHELL"
- **SHELL FLANGE-A** / "SHELL FRANGE-A" / "シェルフランジA" / "shell flange a" → 部品名: "SHELL FLANGE-A"
- **SHELL FLANGE-B** / "SHELL FRANGE-B" / "シェルフランジB" / "shell flange b" → 部品名: "SHELL FLANGE-B"
- **COVER RING** / "カバーリング" / "cover ring" → 部品名: "COVER RING"

**製造番号の抽出ルール：**
- 各部品名に対応する製造番号・管理番号・証明書番号を抽出
- ハイフン、英数字を含む完全な番号（例: 680173, 063-19234, FB-001234, CR-001234）
- **表形式の場合：**
  - 部品名が列ヘッダーにある場合、対応する列の値を抽出
  - 部品名が行ラベルにある場合、対応する行の値を抽出
  - 部品名と製造番号が同じ行にある場合、必ず対で抽出
- **部品名と製造番号の対応関係を正確に保持してください**

**抽出不要な項目：**
- 容器番号（Certificate No.等）は抽出不要
- ロット番号、製造日等の他の情報は抽出不要

以下のJSON形式で出力してください：

{
  "product_grade": "NM-810FC",
  "parts": [
    {
      "part_name": "SHELL",
      "manufacturing_no": "680173",
      "confidence": 0.95
    },
    {
      "part_name": "SHELL FLANGE-A",
      "manufacturing_no": "680174",
      "confidence": 0.92
    },
    {
      "part_name": "SHELL FLANGE-B",
      "manufacturing_no": "680175",
      "confidence": 0.92
    },
    {
      "part_name": "COVER RING",
      "manufacturing_no": "680176",
      "confidence": 0.90
    }
  ],
  "confidence": 0.93
}

## 注意事項：
- 日本語・英語・数字すべてを正確に読み取る
- 表形式のデータは構造を保持し、部品名と製造番号の対応を正確に認識
- 小さい文字や薄い文字も見逃さない
- 手書き文字も可能な限り読み取る
- 製造番号が不明な部品は配列から除外
- JSON以外は出力しない
`;

    console.log(`ミルシート部品情報OCR処理開始: ${fileName}`);
    
    // OCR実行
    const result = await model.generateContent([ocrPrompt, imagePart]);
    const response = await result.response;
    let extractedText = response.text();

    // JSONのクリーニング
    extractedText = extractedText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    // JSON解析
    let parsedData;
    try {
      parsedData = JSON.parse(extractedText);
    } catch (parseError) {
      console.error('JSON parse error:', parseError);
      console.error('Extracted text:', extractedText);
      throw new Error(`OCR結果のJSON解析に失敗しました: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
    }

    const processingTime = Date.now() - startTime;
    console.log(`ミルシート部品情報OCR完了 (${processingTime}ms): ${parsedData.parts?.length || 0}件の部品情報抽出`);

    // 結果の構造化
    const result_data: MillSheetPartItemsData = {
      parts: parsedData.parts || [],
      product_grade: parsedData.product_grade || null,
      extraction_timestamp: new Date().toISOString(),
      confidence: parsedData.confidence || 0.85,
    };

    return result_data;

  } catch (error) {
    console.error('ミルシート部品情報OCRエラー:', error);
    throw error;
  }
}
