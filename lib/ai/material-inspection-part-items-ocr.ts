/**
 * 材料検査成績表から部品情報を抽出するOCRロジック
 * 部品名と材質をセットで読み取る
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

export interface MaterialInspectionPartItem {
  part_name: string;        // 部品名（例：シェル、シェルフランジ、カバーリング）
  part_number: string | null; // 部品番号（例：ASO22066、004-38435）
  material: string | null;  // 材質（例：A5052TD-H32）
  confidence: number;       // 抽出信頼度（0.0-1.0）
}

export interface MaterialInspectionPartItemsData {
  parts: MaterialInspectionPartItem[];
  product_grade: string | null; // グレード情報も抽出
  extraction_timestamp: string;
  confidence: number;
}

/**
 * 材料検査成績表から部品情報（部品名・材質）を抽出
 */
export async function extractMaterialInspectionPartItems(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<MaterialInspectionPartItemsData> {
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

    // 材料検査成績表専用の部品情報抽出プロンプト（改訂版）
    const ocrPrompt = `
【OCR抽出指示書 - 材料検査成績表】

## 1. 目的
この画像またはPDFファイルから、以下の3項目の情報を正確に読み取り、部品情報として出力してください：
- **部品名**
- **部品番号**
- **部品材質**

## 2. 画像の前処理
**【重要】画像が90度回転している可能性があります。OCR処理の前に、必ず正しい向きに画像を補正してください。**

## 3. 抽出項目の定義とルール

### 項目1：部品名
**ラベル（項目名）の別称:**
- 「品目」という記載を探してください
- **ラベルが見つからない場合、書類の欄外に手書きされている文字列が品目である可能性が高いです**
- 手書き文字の読み取りも積極的に行ってください

**出力例:**
- \`NM-B02 キャップ\`
- \`シェル\`
- \`シェルフランジ\`
- \`カバーリング\`

**注意点:**
- 対象の文字列が記載されていない場合は null を設定
- 英語表記の場合はカタカナに正規化：
  - "SHELL" → "シェル"
  - "SHELL FLANGE-A" または "SHELL FRANGE-A" → "シェルフランジA"
  - "SHELL FLANGE-B" または "SHELL FRANGE-B" → "シェルフランジB"
  - "COVER RING" → "カバーリング"

### 項目2：部品番号
**ラベル（項目名）の別称（以下のいずれかに紐づく値を抽出）:**
- \`製造番号\`
- \`workNo\`
- \`作業番号\`
- \`受注番号\`
- \`ODER No.\`
- \`ORDER No.\`
- \`LotNo.\`
- \`制作No.\`

**出力例:**
- \`ASO22066\`
- \`004-38435\`
- \`063-19234\`

### 項目3：部品材質
**ラベル（項目名）の別称（以下のいずれかに紐づく値を抽出）:**
- \`規格\`
- \`種類・質別\`
- \`Product\`
- \`品種/材質\`
- \`COMMODITY\`
- \`種類品別\`

**【重要】抽出ルール:**
1. **値はアルファベットの \`A\` で始まることが多いです**
2. \`JIS H 4040 A5056BE-H112\` のように他の情報と併記されている場合は、**\`A\` から始まる部分のみを抽出**してください
3. **【最重要】値の結合ルール:**
   - 規格の値は \`A<文字列>-<文字列>\` のように、**ハイフンで連結される形式**が基本です
   - ただし、\`A<文字列>\` の部分と \`-<文字列>\` の部分が、**表の別のセルや、大きく離れた位置に記載されている**場合があります
   - **\`A\`で始まる値を見つけたら、同じ行の右側も確認し、ハイフン (\`-\`) から始まる文字列があれば、それらを結合して一つの値としてください**

**出力例:**
- **（結合が必要なケース）** \`種類・質別\`の欄に \`A6063TE\` があり、隣のセルに \`- T5\` と記載があれば → \`A6063TE-T5\` と出力
- **（結合が必要なケース）** \`A5052TD\` と \`-H32\` が別セルに記載 → \`A5052TD-H32\` と出力
- **（結合が不要なケース）** \`規格\`の欄に \`A5056BD-H34\` とまとめて記載 → そのまま \`A5056BD-H34\` と出力

## 4. 出力形式
以下のJSON形式で出力してください：

{
  "product_grade": "製品グレード（例: NM-810FC）※あれば抽出",
  "parts": [
    {
      "part_name": "シェル",
      "part_number": "ASO22066",
      "material": "A5052TD-H32",
      "confidence": 0.95
    },
    {
      "part_name": "シェルフランジA",
      "part_number": "004-38435",
      "material": "A5056BE-H112",
      "confidence": 0.92
    }
  ],
  "confidence": 0.93
}

## 5. 全体の注意事項
- 日本語・英語・数字すべてを正確に読み取る
- 表形式のデータは構造を保持し、各行を個別の部品として抽出
- **小さい文字や薄い文字も見逃さない**
- **手書き文字も可能な限り読み取る**
- **欄外の手書きメモも確認する**
- 値が不明な場合は null を設定
- 部品名と部品番号と材質を必ずセットで抽出
- JSON以外は出力しない
`;

    console.log(`材料検査成績表部品情報OCR処理開始: ${fileName}`);
    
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
    console.log(`材料検査成績表部品情報OCR完了 (${processingTime}ms): ${parsedData.parts?.length || 0}件の部品情報抽出`);

    // 結果の構造化
    const result_data: MaterialInspectionPartItemsData = {
      parts: parsedData.parts || [],
      product_grade: parsedData.product_grade || null,
      extraction_timestamp: new Date().toISOString(),
      confidence: parsedData.confidence || 0.85,
    };

    return result_data;

  } catch (error) {
    console.error('材料検査成績表部品情報OCRエラー:', error);
    throw error;
  }
}
