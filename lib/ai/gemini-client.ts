import { GoogleGenerativeAI } from '@google/generative-ai';
import { OCRResult, StructuredData, FileType } from '@/lib/types/ocr';

// Geminiクライアントの初期化
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Vision-Pro モデルを使用（OCRに最適化）
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: {
    temperature: 0.1, // 精度重視
    topP: 0.8,
    topK: 40,
  }
});

// 高速処理用のモデル（簡略化）
const fastModel = genAI.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: {
    temperature: 0.0, // 最高精度
    topP: 0.7,
    topK: 20,
    maxOutputTokens: 2048, // 出力を制限して高速化
  }
});

// 統一型定義をインポート
export {
  type OCRResult,
  type StructuredData,
  type MeasurementData,
  type ChemicalComposition,
  type MechanicalProperties,
  type FileType,
  type OCRProcessingResult,
  FIELD_MAPPINGS,
  INSPECTION_RESULT_MAPPING,
  FILE_TYPE_LABELS
} from '@/lib/types/ocr';

/**
 * PDF/画像ファイルからテキストを抽出する（ファイルタイプ別対応）
 */
export async function extractTextFromFile(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  fileType?: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report'
): Promise<OCRResult> {
  const startTime = Date.now();
  
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    // ファイル形式の確認
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }

    // Gemini Vision APIに送信するためのデータ準備
    const imagePart = {
      inlineData: {
        data: fileBuffer.toString('base64'),
        mimeType: mimeType,
      },
    };

    // ファイルタイプ別のOCR用プロンプト
    const prompt = getFileTypeSpecificOCRPrompt(fileType, fileName);

    // Gemini API呼び出し
    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    const extractedText = response.text();

    const processingTime = Date.now() - startTime;

    // 信頼度の計算（簡易的）
    const confidence = calculateConfidence(extractedText, fileName);

    return {
      extractedText,
      confidence,
      processing_time: processingTime,
    };

  } catch (error) {
    const processingTime = Date.now() - startTime;
    console.error('OCR extraction error:', error);
    
    return {
      extractedText: '',
      confidence: 0,
      processing_time: processingTime,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

/**
 * 高速OCR処理（1回のAPI呼び出しで完結）
 */
export async function extractStructuredDataDirectly(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  fileType: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report'
): Promise<StructuredData> {
  const startTime = Date.now();
  
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    // ファイル形式の確認
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }

    // 画像サイズの最適化（高速化のため）
    const optimizedBuffer = await optimizeImageForOCR(fileBuffer, mimeType);
    
    // Gemini Vision APIに送信するためのデータ準備
    const imagePart = {
      inlineData: {
        data: optimizedBuffer.toString('base64'),
        mimeType: mimeType,
      },
    };

    // 高速処理用の簡潔なプロンプト
    const fastPrompt = getFastExtractionPrompt(fileType);

    console.log('高速OCR処理開始:', fileName);
    
    // 1回のAPI呼び出しで構造化データを直接取得
    const result = await fastModel.generateContent([fastPrompt, imagePart]);
    const response = await result.response;
    const structuredResponse = response.text();
    
    const processingTime = Date.now() - startTime;
    console.log('高速OCR処理完了:', processingTime, 'ms');

    // JSONパース（マークダウン記法対応）
    let cleanResponse = structuredResponse;
    
    // ```json と ``` を除去
    cleanResponse = cleanResponse.replace(/```json\s*/g, '');
    cleanResponse = cleanResponse.replace(/```\s*$/g, '');
    cleanResponse = cleanResponse.trim();
    
    console.log('高速OCR - クリーンアップ後のレスポンス:', cleanResponse.substring(0, 300) + '...');
    
    const parsedData = JSON.parse(cleanResponse);
    
    // ファイル種別に応じた安全性チェックと最終データ生成
    const safeData: StructuredData = {
      ...parsedData,
      confidence_score: Math.min(0.9, Math.max(0.3, parsedData.confidence_score || 0.7)),
      extraction_timestamp: new Date().toISOString(),
      extracted_text: structuredResponse, // 元のレスポンスも保持
    };

    // ファイル種別に応じたデフォルト値設定
    if (fileType === 'inspection_report') {
      safeData.product_grade = safeData.product_grade || parsedData.grade || '';
      safeData.measurements = safeData.measurements || [];
    } else if (fileType === 'mill_sheet_list') {
      safeData.product_grade = safeData.product_grade || '';
      safeData.parts = safeData.parts || parsedData.parts || [];
      console.log('ミルシート parts配列:', safeData.parts);
    } else if (fileType === 'material_inspection_report') {
      safeData.product_spec = safeData.product_spec || '';
      safeData.manufacturing_no = safeData.manufacturing_no || '';
    }

    console.log('高速OCR抽出成功:', Object.keys(safeData));
    console.log('寸法データ件数:', safeData.measurements?.length || 0);
    console.log('ミルシート parts件数:', safeData.parts?.length || 0);
    
    return safeData;

  } catch (error) {
    console.error('高速OCR処理エラー:', error);
    
    // フォールバック: 従来の2段階処理（ファイルタイプ付き）
    console.log('フォールバック: 従来処理に切り替え');
    const ocrResult = await extractTextFromFile(fileBuffer, mimeType, fileName, fileType);
    if (ocrResult.error) {
      throw new Error(ocrResult.error);
    }
    
    return await generateStructuredData(ocrResult.extractedText, fileType, fileName);
  }
}

/**
 * ファイルタイプ別OCRプロンプトを生成
 */
function getFileTypeSpecificOCRPrompt(
  fileType?: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
  fileName?: string
): string {
  const baseInstruction = `
以下の点に注意して正確に読み取ってください：
1. 日本語・英語・数字すべてを正確に読み取る
2. 表形式のデータは構造を保持する
3. 小さい文字や薄い文字も見逃さない
4. 手書き文字も可能な限り読み取る
5. 文字が不明瞭な場合は [不明瞭] と表記する

抽出したテキストをそのまま返してください。追加の説明は不要です。
`;

  switch (fileType) {
    case 'inspection_report':
      return `
あなたは検査成績表の専門OCRシステムです。この検査成績表から、特に以下の情報を重点的に抽出してください：

## 重点抽出項目：
### 1. 製品グレード（最重要）
- 材質規格（例: SUS304, SS400, A5056TE-H112, NM-810FC）
- プレート種別、規格番号

### 2. 容器番号（重要）
- 単一番号（例: 60012）
- 範囲指定（例: 252096-252110）
- 複数列挙（例: 252096, 252097, 252098）

### 3. 寸法測定データ（重要）
- 容器番号別のA～J項目の測定値
- 表形式データの構造を保持

### 4. 検査結果（重要）
- 非破壊検査結果
- 外観検査結果
- 色調検査結果

### 5. その他の情報
- 本数情報（明示的な本数や容器番号から算出）
- 寸法図面番号、組立・部品図番号
- 品名、材質、発行日
${baseInstruction}
`;

    case 'mill_sheet_list':
      return `
あなたはミルシート一覧の専門OCRシステムです。このミルシート一覧から、部品情報を正確に抽出してください。

## 最重要抽出項目：

### 1. 製品グレード（必須・照合項目）
- 材質規格（例: NM-810FC, A5052TD-H32, SUS304, SS400）
- プレート種別、規格番号
- 「グレード」「規格」「Product」「材質」欄から抽出
- **必ず抽出してください**

### 2. 部品情報（必須・部品名と製造番号を対で抽出）

**各部品について、以下の情報を必ず対で抽出してください：**
- 部品名（SHELL、SHELL FLANGE-A、SHELL FLANGE-B、COVER RING等）
- 製造番号・証明書番号・管理番号

**部品名の表記ゆれ対応：**
- "SHELL" / "シェル" → "SHELL"
- "SHELL FLANGE-A" / "SHELL FRANGE-A" / "シェルフランジA" → "SHELL FLANGE-A"
- "SHELL FLANGE-B" / "SHELL FRANGE-B" / "シェルフランジB" → "SHELL FLANGE-B"  
- "COVER RING" / "カバーリング" → "COVER RING"

**製造番号の抽出ルール：**
- 各部品名に対応する製造番号を正確に抽出
- ハイフン、英数字を含む完全な番号（例: 680173, 063-19234, FB-001234）
- **表形式の場合、部品名の行/列と製造番号の行/列の対応を正確に認識**
- 部品名と製造番号が同じ行にある場合、必ず対で抽出
- 部品名が列ヘッダー、製造番号が各セルの場合も対応

**重要：容器番号は抽出不要です**

## 抽出要件：
- 表形式データの場合、各行を個別に処理し、部品名と製造番号の対応関係を保持
- 小さい文字や薄い文字も見逃さない
- 手書き文字も可能な限り読み取る
- 部品の順序を保持
- データがない部品は配列から除外（nullではなく）
${baseInstruction}
`;

    case 'material_inspection_report':
      return `
あなたは材料検査成績表の専門OCRシステムです。この材料検査成績表から、以下の2つの情報のみを重点的に抽出してください：

## 重点抽出項目（この2項目のみ）：
### 1. 作業番号（最重要）
- 製造番号、作業番号、ロット番号、管理番号
- 検査記録表の製造番号との照合に使用
- 例: 680173, LOT-001234, W-2024-001

### 2. 規格（最重要）
- 材質規格、Product規格
- 検査成績表の材質との照合に使用
- 例: SUS304, A5052TD-H32, A5056TE-H112, NM-810FC

## 抽出要件：
- 作業番号と規格の2項目のみを正確に抽出
- 化学成分、機械的性質は抽出不要
- 部品名、試験日等の他の情報は抽出不要
- 作業番号は製造番号との照合用
- 規格は材質との照合用
${baseInstruction}
`;

    default:
      return `
このファイルから、すべてのテキストを正確に抽出してください。
${baseInstruction}
`;
  }
}

/**
 * 高速処理用の簡潔なプロンプト生成（全ファイルタイプ対応）
 */
function getFastExtractionPrompt(fileType: string): string {
  switch (fileType) {
    case 'inspection_report':
    return `
この検査成績表から重要項目を正確に抽出してください。

**最優先で抽出する項目：**
1. 製品グレード（例：NM-810FC, A5052TD-H32, SS400 など）
2. 容器番号（例：252096-252110, 252296, No.252096～252110 など）
3. 本数・数量（例：15本, 15個, 15台 など）

{
  "product_grade": "製品グレード（材質名・規格名）",
  "container_serial_no_text": "容器番号（最小番号～最大番号の範囲形式）",
  "container_numbers": ["252096", "252097", "252098"],
  "declared_quantity": 数量（数値のみ）,
  "inspection_date": "検査日（YYYY-MM-DD形式）",
  "dimension_drawing_no": "寸法図面番号",
  "assembly_drawing_no": "組立図面番号",
  "measurements": [
    {
      "container_no": "容器番号",
      "A": 測定値A,
      "B": 測定値B,
      "C": 測定値C,
      "D": 測定値D,
      "E": 測定値E,
      "F": 測定値F,
      "G": 測定値G,
      "H": 測定値H,
      "I": 測定値I,
      "J": 測定値J
    }
  ],
  "ndt_inspection_result": "非破壊検査結果",
  "appearance_inspection_result": "外観検査結果",
  "color_tone_inspection_result": "色調検査結果",
  "confidence_score": 0.9
}

**重要な抽出ルール：**
- product_grade: 「グレード」「規格」「Product」などから抽出（SUS304等の材質記号は除外）
- container_serial_no_text: 元の表記をそのまま抽出
- container_numbers: 容器番号を個別配列で抽出（連続番号252296252297252298は["252296","252297","252298"]に分割）
- inspection_date: 文書記載の検査日を正確に抽出（YYYY-MM-DD形式）
- dimension_drawing_no: 図面番号を完全抽出（REV.C等も含む）
- assembly_drawing_no: 組立図面番号を完全抽出（REV.G等も含む）
- ndt_inspection_result: 実際の検査結果を抽出（ラベルではなく結果）
- declared_quantity: 「本数」「数量」から数値抽出（明記なしなら配列個数）
- **寸法測定値**: 空セル・「-」・空白は必ずnull、数値のみ抽出
- JSONのみ出力、説明文不要
`;

    case 'mill_sheet_list':
      return `
このミルシート一覧から、以下のJSONフォーマットで部品情報を正確に抽出してください：

{
  "product_grade": "製品グレード（例: NM-810FC, A5052TD-H32, SUS304）",
  "parts": [
    {
      "part_name": "SHELL",
      "manufacturing_no": "680173"
    },
    {
      "part_name": "SHELL FLANGE-A",
      "manufacturing_no": "680174"
    },
    {
      "part_name": "SHELL FLANGE-B",
      "manufacturing_no": "680175"
    },
    {
      "part_name": "COVER RING",
      "manufacturing_no": "680176"
    }
  ],
  "confidence_score": 0.95
}

**最重要抽出ルール：**

### 1. 製品グレード（必須）
- グレード・規格・材質情報を最優先で抽出（照合項目）
- 例: NM-810FC, A5052TD-H32, SUS304

### 2. 部品情報（必須・対で抽出）
**各部品について、部品名と製造番号を必ず対で抽出してください：**

**部品名の表記ゆれに注意：**
- "SHELL" または "シェル" → "SHELL"
- "SHELL FLANGE-A", "SHELL FRANGE-A", "シェルフランジA" → "SHELL FLANGE-A"
- "SHELL FLANGE-B", "SHELL FRANGE-B", "シェルフランジB" → "SHELL FLANGE-B"
- "COVER RING", "カバーリング" → "COVER RING"

**製造番号の抽出ルール：**
- 各部品名に対応する製造番号・管理番号・証明書番号を抽出
- 完全な番号を抽出（ハイフン、英数字含む）
- 例: 680173, 063-19234, FB-001234, CR-001234
- 表形式の場合、部品名と製造番号の対応関係を保持
- 部品名の行/列と製造番号の行/列の対応を正確に認識

**抽出要件：**
- 容器番号は抽出不要
- 表形式の場合、各行を個別に処理し、部品名と製造番号を対で抽出
- 部品の順序を保持
- データがない場合はnullではなく、その部品を配列から除外
- JSONのみ出力、説明文不要
`;

    case 'material_inspection_report':
      return `
この材料検査成績表から以下の情報を抽出してください：

{
  "work_number": "作業番号（製造番号・ロット番号・管理番号）",
  "material_specification": "材質規格（Product規格）",
  "parts": [
    {
      "part_name": "部品名",
      "part_number": "部品番号（製造番号）",
      "material": "部品材質"
    }
  ],
  "confidence_score": 0.9
}

**最重要抽出ルール：**

### 1. 作業番号（work_number）の抽出【最優先】
**【重要】作業番号は製造番号と同義です。以下のラベルまたは近くの値を最優先で探してください：**

**主要ラベル（優先順位順）：**
- 「作業番号」「製造番号」「Work No.」「Manufacturing No.」
- 「ロット番号」「Lot No.」「管理番号」「Order No.」
- 「受注番号」「制作No.」「ODER No.」

**抽出パターン：**
- 数値のみの文字列（例: 680173, 063-19234, 004-38435）
- 英数字の組み合わせ（例: LOT-001234, W-2024-001, ASO22066）
- ハイフンを含む番号（例: 063-19234, 004-38435）

**抽出時の注意点：**
- **表形式の場合は、ラベルと値の対応関係を正確に把握**
- **手書き文字も含めて積極的に読み取り**
- **欄外の手書きメモも確認**
- **複数の候補がある場合は最も明確なものを選択**
- **不明な場合は空文字列ではなく、推測できる値を記載**

### 2. 材質規格（material_specification）の抽出
以下のラベルまたは近くの値を探してください：
- 「材質規格」「Product」「規格」「種類・質別」
- 「COMMODITY」「品種/材質」「種類品別」

**材質記号の例：**
- SUS304, A5052TD-H32, A5056TE-H112, NM-810FC
- A6063TE-T5, A5056BD-H34

**抽出時の注意点：**
- 表形式の場合は、ラベルと値の対応関係を正確に把握
- 手書き文字も含めて読み取り
- 不明な場合は空文字列ではなく、推測できる値を記載
- 複数の候補がある場合は最も適切なものを選択
- 化学成分、機械的性質、部品名等は抽出不要
- データがない場合はnull
- JSONのみ出力、説明文不要

### 3. 部品情報（parts）の抽出【オプション】
**部品名、部品番号、部品材質をセットで抽出してください：**

**【重要】部品情報は必須ではありません。部品名が記載されていない材料検査成績表もあります。**

**部品名の抽出：**
- 「品目」「部品名」「Part Name」「品目名」等のラベルを探す
- **手書き文字も含めて積極的に読み取り**
- **欄外の手書きメモも確認**
- **英語表記の場合はカタカナに正規化（SHELL → シェル等）**
- **表形式の場合は各行の部品名を正確に識別**

**部品名の正規化ルール：**
- "SHELL" → "シェル"
- "SHELL FLANGE-A" → "シェルフランジA"
- "SHELL FLANGE-B" → "シェルフランジB"
- "COVER RING" → "カバーリング"

**部品番号の抽出：**
- 各部品に対応する製造番号・管理番号を抽出
- 作業番号と同じ値の場合もある
- 表形式の場合は部品名と同じ行の番号を抽出

**部品材質の抽出：**
- 各部品の材質規格を抽出
- 材質記号（例: A5052TD-H32, SUS304等）
- 表形式の場合は部品名と同じ行の材質を抽出

**抽出時の注意点：**
- **部品名が記載されていない場合は、parts配列を空配列[]として出力**
- **部品名、部品番号、部品材質は必ずセットで抽出**
- **表形式の場合は行ごとに処理し、部品名と対応する番号・材質を正確にマッチング**
- **データがない部品は配列から除外**
- **手書き文字も含めて読み取り**
- **部品名が不明な場合は推測して記載**

**照合用途：**
- work_number: 検査記録表の製造番号との照合に使用
- material_specification: 検査成績表の材質との照合に使用
- parts: 部品別の材質情報を検査成績表に反映（部品情報がある場合のみ）
`;

    default:
  return `この文書から構造化データをJSON形式で抽出してください。`;
  }
}

/**
 * 抽出されたテキストから構造化データを生成する
 */
export async function generateStructuredData(
  extractedText: string,
  fileType: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
  fileName: string
): Promise<StructuredData> {
  console.log('=== 構造化データ生成開始 ===');
  console.log('ファイル名:', fileName);
  console.log('ファイル種別:', fileType);
  console.log('抽出テキスト長:', extractedText?.length || 0);
  console.log('抽出テキストサンプル:', extractedText?.substring(0, 200) + '...');
  
  try {
    // ファイル種別に応じた構造化プロンプト
    const structuringPrompt = getStructuringPrompt(fileType, extractedText);
    console.log('使用するプロンプト長:', structuringPrompt.length);
    
    console.log('Gemini API呼び出し開始...');
    const result = await model.generateContent(structuringPrompt);
    const response = await result.response;
    const structuredResponse = response.text();
    
    console.log('Gemini APIレスポンス受信');
    console.log('レスポンス長:', structuredResponse?.length || 0);
    console.log('レスポンスサンプル:', structuredResponse?.substring(0, 500) + '...');

    // JSONパース試行（改善版）
    try {
      console.log('JSON抽出・パース開始...');
      
      // マークダウンのコードブロック記法を除去
      let cleanResponse = structuredResponse;
      
      // ```json と ``` を除去
      cleanResponse = cleanResponse.replace(/```json\s*/g, '');
      cleanResponse = cleanResponse.replace(/```\s*$/g, '');
      cleanResponse = cleanResponse.trim();
      
      console.log('クリーンアップ後のレスポンス:', cleanResponse.substring(0, 300) + '...');
      
      // JSONをパース
      const parsedData = JSON.parse(cleanResponse);
      
      // ファイル種別に応じた配列処理
      let dataToProcess: any;
      if (Array.isArray(parsedData)) {
        if (fileType === 'mill_sheet_list') {
          // ミルシートの場合は配列全体を保持し、最初の要素をベースに全データを統合
          dataToProcess = parsedData[0] || {};
          // 配列データを mill_sheet_data として保存
          dataToProcess.mill_sheet_data = parsedData;
          console.log('ミルシート配列データ処理:', parsedData.length, '件');
        } else {
          // その他の場合は最初の要素を使用
          dataToProcess = parsedData[0] || {};
        }
      } else {
        dataToProcess = parsedData;
      }
      
      console.log('JSON解析成功:', Object.keys(dataToProcess));
      
      // ファイル種別に応じた安全性チェック
      let safeData: StructuredData = {
        ...dataToProcess,
        confidence_score: calculateStructuringConfidence(dataToProcess, fileType),
        extraction_timestamp: new Date().toISOString(),
        extracted_text: extractedText,
      };

      // ファイル種別に応じたフォールバック処理
      if (fileType === 'inspection_report') {
        // 新旧フィールド名の両方をサポート
        safeData.product_grade = safeData.product_grade || safeData.grade || extractGradeFromText(extractedText) || '';
        
        // 容器番号の処理（配列から文字列への変換も含む）
        const containerNumbers = safeData.container_numbers || extractContainerNumbersFromText(extractedText) || [];
        safeData.container_numbers = containerNumbers; // 配列として保持
        safeData.container_serial_no_text = safeData.container_serial_no_text || 
                                           safeData.container_serial_no ||
                                           (Array.isArray(containerNumbers) && containerNumbers.length > 0 ? 
                                            (containerNumbers.length === 1 ? containerNumbers[0] : 
                                             `${containerNumbers[0]}-${containerNumbers[containerNumbers.length - 1]}`) : '') || '';
        
        // 数量の処理（容器番号配列からの計算も含む）
        safeData.declared_quantity = safeData.declared_quantity || 
                                    safeData.quantity || 
                                    safeData.explicit_quantity ||
                                    extractQuantityFromText(extractedText) ||
                                    (containerNumbers.length > 0 ? containerNumbers.length : undefined);
        
        // 寸法測定データの後処理
        safeData.measurements = safeData.measurements || [];
        console.log('=== 寸法測定データ後処理開始 ===');
        console.log('処理前のmeasurements:', safeData.measurements);
        
        // 寸法測定データの空値処理
        if (Array.isArray(safeData.measurements)) {
          safeData.measurements = safeData.measurements.map((measurement: any, index: number) => {
            console.log(`容器${index + 1}の処理前データ:`, measurement);
            const cleanMeasurement = { ...measurement };
            
            // A～Jの各測定値をチェック
            ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].forEach(key => {
              const value = cleanMeasurement[key];
              
              // 空値、「-」、空文字、0以下の値はnullに変換
              if (value === '' || value === '-' || value === null || value === undefined || 
                  (typeof value === 'string' && value.trim() === '') ||
                  (typeof value === 'number' && value <= 0)) {
                cleanMeasurement[key] = null;
              } else if (typeof value === 'string') {
                // 文字列の場合は数値に変換を試行
                const numValue = parseFloat(value);
                cleanMeasurement[key] = !isNaN(numValue) && numValue > 0 ? numValue : null;
              }
            });
            
            console.log(`容器${index + 1}の処理後データ:`, cleanMeasurement);
            return cleanMeasurement;
          });
          console.log('処理後のmeasurements:', safeData.measurements);
        }
        
        // 検査結果（新旧フィールド名対応）
        safeData.ndt_inspection_result = safeData.ndt_inspection_result || 
                                        safeData.nondestructive_inspection || 
                                        safeData.ndt_result || '';
        safeData.appearance_inspection_result = safeData.appearance_inspection_result || 
                                              safeData.appearance || 
                                              safeData.appearance_result || '';
        safeData.color_tone_inspection_result = safeData.color_tone_inspection_result || 
                                               safeData.color_tone || 
                                               safeData.color_tone_result || '';
        
        // 図面番号
        safeData.dimension_drawing_no = safeData.dimension_drawing_no || safeData.drawing_no || '';
        safeData.assembly_drawing_no = safeData.assembly_drawing_no || safeData.assembly_part_drawing_no || '';
      } else if (fileType === 'mill_sheet_list') {
        const extractedContainers = extractContainerNumbersFromText(extractedText) || [];
        safeData.container_no = safeData.container_no || extractedContainers[0] || '';
        
        // ミルシート特有のパターンでSHELL番号を抽出
        const shellMatch = extractedText.match(/SHELL\s*No\.\s*([A-Z0-9\-]+)/i);
        safeData.shell_no = safeData.shell_no || shellMatch?.[1] || '';
        
        // SHELL FRANGE-A/B番号を抽出
        const flangeAMatch = extractedText.match(/SHELL\s*FRANGE-A\s*([A-Z0-9\-]+)/i);
        const flangeBMatch = extractedText.match(/SHELL\s*FRANGE-B\s*([A-Z0-9\-]+)/i);
        safeData.shell_flange_a_no = safeData.shell_flange_a_no || flangeAMatch?.[1] || '';
        safeData.shell_flange_b_no = safeData.shell_flange_b_no || flangeBMatch?.[1] || '';
        
        // COVER RING番号を抽出
        const coverRingMatch = extractedText.match(/COVER\s*RING\s*([A-Z0-9\-]+)/i);
        safeData.cover_ring_no = safeData.cover_ring_no || coverRingMatch?.[1] || '';
      } else if (fileType === 'material_inspection_report') {
        // 材料検査成績表では work_number と material_specification を使用
        safeData.work_number = safeData.work_number || (extractContainerNumbersFromText(extractedText) || [])[0] || '';
        safeData.material_specification = safeData.material_specification || extractGradeFromText(extractedText) || '';
        safeData.part_name = safeData.part_name || extractProductNameFromText(extractedText) || '';
        
        // データベース保存用のフィールドも設定
        safeData.product_spec = safeData.material_specification;
        safeData.manufacturing_no = safeData.work_number;
        
        console.log('材料検査成績表フィールドマッピング:', {
          work_number: safeData.work_number,
          material_specification: safeData.material_specification,
          product_spec: safeData.product_spec,
          manufacturing_no: safeData.manufacturing_no
        });
      }

      console.log('構造化データ生成成功:', Object.keys(safeData));
      console.log('信頼度スコア:', safeData.confidence_score);
      return safeData;
    } catch (parseError) {
      console.error('=== JSON解析エラー ===');
      console.error('エラー:', parseError);
      console.error('元のレスポンス全体:', structuredResponse);
      console.log('フォールバック処理に移行...');
      // フォールバック: 基本的な構造化データを返す
      return createFallbackStructuredData(extractedText, fileType);
    }

  } catch (error) {
    console.error('=== 構造化データ生成エラー ===');
    console.error('エラー:', error);
    console.log('フォールバック処理実行...');
    const fallbackData = createFallbackStructuredData(extractedText, fileType);
    console.log('フォールバックデータ:', Object.keys(fallbackData));
    return fallbackData;
  }
}

/**
 * ファイル種別に応じた構造化プロンプトを生成
 */
function getStructuringPrompt(
  fileType: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
  extractedText: string
): string {
  const basePrompt = `
以下のテキストから構造化データを抽出し、JSON形式で返してください。
存在しない項目は null にしてください。

抽出対象テキスト:
${extractedText}

`;

  switch (fileType) {
    case 'inspection_report':
      return basePrompt + `
検査成績表として、以下の項目のみを抽出してください：

{
  "product_grade": "製品グレード（例: NM-810FC, A5052TD-H32）",
  "container_serial_no_text": "容器番号（最小番号～最大番号の範囲形式）",
  "container_numbers": ["252096", "252097", "252098", "..."],
  "declared_quantity": "申告数量（本数）",
  "inspection_date": "検査日（YYYY-MM-DD形式）",
  "dimension_drawing_no": "寸法測定箇所指定図番号",
  "assembly_drawing_no": "組立・部品図番号",
  "measurements": [
    {
      "container_no": "252296",
      "A": 12.87,
      "B": 1000,
      "C": 238.74,
      "D": 215.27,
      "E": 7.63,
      "F": 229.98,
      "G": 248.72,
      "H": 215.22,
      "I": 7.63,
      "J": 239.94
    },
    {
      "container_no": "252297",
      "A": null,
      "B": 1000,
      "C": 238.74,
      "D": 215.13,
      "E": null,
      "F": 229.98,
      "G": 248.72,
      "H": 215.23,
      "I": null,
      "J": 239.94
    }
  ],
  "ndt_inspection_result": "非破壊検査結果（テキスト）",
  "appearance_inspection_result": "外観検査結果（テキスト）",
  "color_tone_inspection_result": "色調検査結果（テキスト）"
}

**重要な抽出ルール：**
- container_numbers: 容器番号を個別に配列で抽出（連続番号252296252297252298252299252300は["252296","252297","252298","252299","252300"]に分割）
- container_serial_no_text: **範囲形式で表記**（例：252296～252300、単一の場合はそのまま）
- inspection_date: 検査実施日を正確に抽出（今日の日付ではなく文書記載の日付）
- dimension_drawing_no: 図面番号を完全に抽出（REV.Cなどリビジョン番号も含む）
- assembly_drawing_no: 組立図面番号を完全に抽出（REV.Gなどリビジョン番号も含む）
- ndt_inspection_result: 「有無」ラベルではなく実際の検査結果（有/無/異常なし等）を抽出
- measurements配列は必ず含める（データがない場合は空配列[]）
- **寸法測定値の重要ルール**:
  - 空のセル、「-」、空白は必ずnullにする
  - 数値が記載されているセルのみ数値として抽出
  - 各容器番号ごとに正確にA～Jの値を対応させる
  - データがない測定箇所は絶対にnullのまま残す
`;

    case 'mill_sheet_list':
      return basePrompt + `
ミルシート一覧表として、以下の項目を抽出してください：

{
  "product_grade": "製品グレード（例: NM-810FC, A5052TD-H32, SUS304）",
  "container_no": "容器 No.",
  "shell_no": "SHELL の No.（例: 063-19234）",
  "shell_flange_a_no": "SHELL FRANGE-A の No.（例: FA-001234）",
  "shell_flange_b_no": "SHELL FRANGE-B の No.（例: FB-001234）", 
  "cover_ring_no": "COVER RING の No.（例: CR-001234）",
  "mill_sheet_data": [
    {
      "container_no": "容器No.",
      "shell_no": "SHELLのNo.",
      "shell_flange_a_no": "SHELL FRANGE-AのNo.",
      "shell_flange_b_no": "SHELL FRANGE-BのNo.",
      "cover_ring_no": "COVER RINGのNo."
    }
  ]
}

**重要な抽出ルール：**
- **product_grade**: グレード・規格・材質情報を最優先で抽出（照合項目として使用）
- **部品No.**: 完全な番号を正確に抽出（ハイフン、英数字含む）
- **mill_sheet_data**: 表形式データは配列として全行抽出
- 各部品の証明書番号や管理番号を正確に抽出
- データが記載されていない場合はnullを設定
- 容器番号に対応する各部品の番号を抽出
`;

    case 'material_inspection_report':
      return basePrompt + `
材料検査成績表として、以下の2項目のみを抽出してください：

{
  "work_number": "作業番号（製造番号・ロット番号・管理番号）",
  "material_specification": "材質規格（Product規格）"
}

**重要な抽出ルール：**
- **work_number**: 作業番号、製造番号、ロット番号、管理番号を抽出（検査記録表の製造番号との照合用）
- **material_specification**: 材質規格、Product規格を抽出（検査成績表の材質との照合用）
- 化学成分、機械的性質、部品名等は抽出不要
- データが記載されていない場合はnullを設定
- この2項目のみに特化した抽出を行う
`;

    default:
      return basePrompt + `{ "error": "Unknown file type" }`;
  }
}

/**
 * 信頼度計算（改善版）
 */
function calculateConfidence(extractedText: string, fileName: string): number {
  if (!extractedText || extractedText.trim().length === 0) {
    return 0.1; // 空でも最低限の信頼度を設定
  }

  let confidence = 0.5; // ベース信頼度を下げる

  // テキストの長さによる加点
  const textLength = extractedText.trim().length;
  if (textLength > 50) confidence += 0.2;
  if (textLength > 200) confidence += 0.1;

  // 日本語文字の存在確認
  if (/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(extractedText)) {
    confidence += 0.15;
  }

  // 英数字の存在確認
  if (/[a-zA-Z0-9]/.test(extractedText)) {
    confidence += 0.1;
  }

  // 数値データの存在確認（より厳密に）
  if (/\d+\.?\d*/.test(extractedText)) {
    confidence += 0.1;
  }

  // 表形式データの確認
  if (/\s+\|\s+/.test(extractedText) || extractedText.includes('\t')) {
    confidence += 0.05;
  }

  // 専門用語の存在確認
  const technicalTerms = ['SUS', '検査', '成績', 'グレード', '材質', '容器', '番号', '規格'];
  const foundTerms = technicalTerms.filter(term => extractedText.includes(term)).length;
  confidence += foundTerms * 0.02;

  // 不明瞭マーカーの減点を緩和
  const unclearMarkers = (extractedText.match(/\[不明瞭\]/g) || []).length;
  confidence -= unclearMarkers * 0.02;

  return Math.max(0.1, Math.min(1, confidence)); // 最低10%は保証
}

/**
 * 構造化データの信頼度計算（改善版）
 */
function calculateStructuringConfidence(
  data: any,
  fileType: string
): number {
  let confidence = 0.3; // ベース信頼度を下げる

  // データが存在するかの基本チェック
  if (!data || typeof data !== 'object') {
    return 0.1;
  }

  // 必須フィールドの存在確認（新しいフィールド名に対応）
  if (fileType === 'inspection_report') {
    if (data.product_grade) confidence += 0.15;
    if (data.container_serial_no_text) confidence += 0.15;
    if (data.declared_quantity && data.declared_quantity > 0) confidence += 0.1;
    if (data.measurements && data.measurements.length > 0) confidence += 0.2; // 寸法データは重要
    if (data.ndt_inspection_result) confidence += 0.1;
    if (data.appearance_inspection_result) confidence += 0.1;
    if (data.color_tone_inspection_result) confidence += 0.1;
    if (data.dimension_drawing_no) confidence += 0.1;
    if (data.assembly_drawing_no) confidence += 0.05;
  } else if (fileType === 'mill_sheet_list') {
    if (data.container_no) confidence += 0.2;
    if (data.shell_no) confidence += 0.2;
    if (data.shell_flange_a_no) confidence += 0.15;
    if (data.shell_flange_b_no) confidence += 0.15;
    if (data.cover_ring_no) confidence += 0.15;
  } else if (fileType === 'material_inspection_report') {
    if (data.product_spec) confidence += 0.2;
    if (data.part_name) confidence += 0.1;
    if (data.manufacturing_no) confidence += 0.15;
    if (data.chemical_composition) confidence += 0.2;
    if (data.mechanical_properties) confidence += 0.15;
  }

  // 抽出されたフィールドの総数による加点
  const extractedFields = Object.keys(data).filter(key => 
    data[key] !== null && 
    data[key] !== undefined && 
    data[key] !== '' &&
    key !== 'confidence_score' &&
    key !== 'extraction_timestamp'
  ).length;
  
  confidence += Math.min(0.1, extractedFields * 0.02);

  return Math.max(0.1, Math.min(1, confidence)); // 最低10%は保証
}

/**
 * フォールバック用の構造化データ作成
 */
function createFallbackStructuredData(
  extractedText: string,
  fileType: string
): StructuredData {
  console.log('=== フォールバック処理開始 ===');
  console.log('ファイル種別:', fileType);
  console.log('テキスト長:', extractedText?.length || 0);
  
  // 基本的なデータ抽出（ファイル種別に関係なく実行）
  const extractedGrade = extractGradeFromText(extractedText) || '';
  const extractedContainers = extractContainerNumbersFromText(extractedText) || [];
  const extractedQuantity = extractQuantityFromText(extractedText) || undefined;
  const extractedProductName = extractProductNameFromText(extractedText) || '';
  const extractedMaterial = extractMaterialFromText(extractedText) || '';
  const extractedMeasurements = extractMeasurementsFromText(extractedText) || [];
  
  console.log('抽出結果:');
  console.log('  - グレード:', extractedGrade);
  console.log('  - 容器番号:', extractedContainers);
  console.log('  - 数量:', extractedQuantity);
  console.log('  - 製品名:', extractedProductName);
  console.log('  - 材質:', extractedMaterial);
  console.log('  - 寸法データ:', extractedMeasurements.length, '件');
  
  // ファイル種別に応じた基本データ構築
  let baseData: StructuredData = {
    confidence_score: 0.1, // 低い信頼度
    extraction_timestamp: new Date().toISOString(),
    extracted_text: extractedText,
    container_numbers: extractedContainers, // 容器番号配列を追加
  };

  // ファイル種別に応じて適切なフィールドを設定
  if (fileType === 'inspection_report') {
    baseData = {
      ...baseData,
      product_grade: extractedGrade,
      container_serial_no_text: extractedContainers.join(', '),
      declared_quantity: extractedQuantity,
      measurements: extractedMeasurements.map((measurement: any) => {
        const cleanMeasurement = { ...measurement };
        
        // A～Jの各測定値をチェック
        ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].forEach(key => {
          const value = cleanMeasurement[key];
          
          // 空値、「-」、空文字、0以下の値はnullに変換
          if (value === '' || value === '-' || value === null || value === undefined || 
              (typeof value === 'string' && value.trim() === '') ||
              (typeof value === 'number' && value <= 0)) {
            cleanMeasurement[key] = null;
          } else if (typeof value === 'string') {
            // 文字列の場合は数値に変換を試行
            const numValue = parseFloat(value);
            cleanMeasurement[key] = !isNaN(numValue) && numValue > 0 ? numValue : null;
          }
        });
        
        return cleanMeasurement;
      }),
    };
  } else if (fileType === 'mill_sheet_list') {
    baseData = {
      ...baseData,
      container_no: extractedContainers[0] || '',
      shell_no: extractedGrade, // とりあえずグレードをシェル番号として設定
    };
  } else if (fileType === 'material_inspection_report') {
    baseData = {
      ...baseData,
      product_spec: extractedGrade,
      part_name: extractedProductName,
      manufacturing_no: extractedContainers[0] || '',
    };
  }

  return baseData;
}

/**
 * 簡易的なグレード抽出（改善版）
 */
function extractGradeFromText(text: string): string | undefined {
  const gradePatterns = [
    // ラベル付きパターン（最優先）
    /グレード[：:\s]*([A-Z0-9\-]+)/i,
    /規格[：:\s]*([A-Z0-9\-]+)/i,
    /Grade[：:\s]*([A-Z0-9\-]+)/i,
    /品名[：:\s]*([A-Z0-9\-]+)/i,
    /製品名[：:\s]*([A-Z0-9\-]+)/i,
    // 具体的なグレード形式（高精度）
    /(NM-\d+[A-Z]*)/i,                    // NM-810FC
    /(SS\d+[A-Z\-]*)/i,                   // SS400
    /(A\d+[A-Z]{2,}[A-Z0-9\-]*)/i,       // A5052TD-H32, A5056TE-H112
    /(A\d+[A-Z]+)/i,                      // A5052TD
    /([A-Z]{2,}\d+[A-Z]*)/i,              // 一般的なグレード形式（SUS除外）
    // 検査成績書タイトルから抽出
    /([A-Z]{2,}-\d+[A-Z]*)\s*検査成績/i,
    /([A-Z0-9\-]{4,})\s*検査成績表/i,
    // 文書の最初に記載されるパターン
    /^([A-Z]{2,}-\d+[A-Z]*)/m,
    /^\s*([A-Z0-9\-]{4,})\s*$/m,
    // より柔軟なパターン
    /([A-Z]+\d+[A-Z\-]+)/i,
  ];

  for (const pattern of gradePatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const grade = match[1].trim();
      
      // SUSで始まる文字列は材質記号なので除外
      if (grade.toUpperCase().startsWith('SUS')) {
        console.log('SUS材質記号をスキップ:', grade);
        continue;
      }
      
      if (grade.length >= 3) { // 最低3文字以上
        console.log('グレード抽出成功:', grade, 'パターン:', pattern.source);
        return grade;
      }
    }
  }

  console.log('グレード抽出失敗 - テキストサンプル:', text.substring(0, 200));
  return undefined;
}

/**
 * 簡易的な容器番号抽出（改善版）
 */
function extractContainerNumbersFromText(text: string): string[] {
  console.log('=== 容器番号抽出開始 ===');
  console.log('入力テキスト（最初の500文字）:', text.substring(0, 500));
  
  const allNumbers: string[] = [];
  
  // Step 1: 全ての6桁数字を抽出
  const sixDigitPattern = /\d{6}/g;
  let match;
  while ((match = sixDigitPattern.exec(text)) !== null) {
    const number = match[0];
    // 容器番号らしい範囲（252000-253000など）をフィルタリング
    const numValue = parseInt(number);
    if (numValue >= 250000 && numValue <= 260000) {
      allNumbers.push(number);
      console.log('6桁数字を発見:', number);
    }
  }
  
  // Step 2: 重複を除去してソート
  const uniqueNumbers = [...new Set(allNumbers)].sort((a, b) => parseInt(a) - parseInt(b));
  console.log('抽出された容器番号配列:', uniqueNumbers);
  
  // Step 3: 連続性をチェックして範囲を特定
  if (uniqueNumbers.length > 1) {
    const minNum = parseInt(uniqueNumbers[0]);
    const maxNum = parseInt(uniqueNumbers[uniqueNumbers.length - 1]);
    console.log(`容器番号範囲: ${minNum} - ${maxNum}`);
    
    // 連続する番号を生成（欠番があっても範囲で表現）
    const fullRange: string[] = [];
    for (let i = minNum; i <= maxNum; i++) {
      fullRange.push(i.toString());
    }
    console.log('完全な範囲配列:', fullRange);
    return fullRange;
  }
  
  console.log('最終的な容器番号配列:', uniqueNumbers);
  return uniqueNumbers;
}

/**
 * 簡易的な数量抽出（改善版）
 */
function extractQuantityFromText(text: string): number | undefined {
  const quantityPatterns = [
    /数量[：:\s]*(\d+)/i,
    /本数[：:\s]*(\d+)/i,
    /(\d+)本/i,
    /(\d+)個/i,
    /Quantity[：:\s]*(\d+)/i,
    // 容器番号の個数から推定（例: 252296-252305 = 10個）
    /(\d{6})-(\d{6})/,
  ];

  for (const pattern of quantityPatterns) {
    const match = text.match(pattern);
    if (match) {
      // 範囲指定の場合は個数を計算
      if (pattern.source.includes('(\\d{6})-(\\d{6})')) {
        const start = parseInt(match[1]);
        const end = parseInt(match[2]);
        const quantity = end - start + 1;
        console.log('数量抽出成功（範囲計算）:', quantity, `(${start}-${end})`);
        return quantity;
      } else {
        const quantity = parseInt(match[1], 10);
        console.log('数量抽出成功:', quantity, 'パターン:', pattern.source);
        return quantity;
      }
    }
  }

  // 容器番号の配列から推定（最大番号 - 最小番号 + 1）
  const containerNumbers = extractContainerNumbersFromText(text);
  if (containerNumbers.length > 0) {
    const numericContainers = containerNumbers
      .map(num => parseInt(num))
      .filter(num => !isNaN(num))
      .sort((a, b) => a - b);
      
    if (numericContainers.length > 1) {
      const minNumber = numericContainers[0];
      const maxNumber = numericContainers[numericContainers.length - 1];
      const calculatedQuantity = maxNumber - minNumber + 1;
      console.log('数量抽出成功（範囲計算）:', calculatedQuantity, `(${minNumber}-${maxNumber})`);
      return calculatedQuantity;
    } else if (numericContainers.length === 1) {
      console.log('数量抽出成功（単一容器）:', 1);
      return 1;
    } else {
      console.log('数量抽出成功（配列数）:', containerNumbers.length);
      return containerNumbers.length;
    }
  }

  console.log('数量抽出失敗');
  return undefined;
}

/**
 * 簡易的な製品名抽出
 */
function extractProductNameFromText(text: string): string | undefined {
  const productPatterns = [
    /品名[：:\s]*([^\n\r]+)/i,
    /製品名[：:\s]*([^\n\r]+)/i,
    /Product[：:\s]*([^\n\r]+)/i,
  ];

  for (const pattern of productPatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * 簡易的な材質抽出
 */
function extractMaterialFromText(text: string): string | undefined {
  const materialPatterns = [
    /材質[：:\s]*([^\n\r]+)/i,
    /Material[：:\s]*([^\n\r]+)/i,
    /(SUS\d+|SS\d+|A\d+[A-Z\-]*)/i,
  ];

  for (const pattern of materialPatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * 寸法測定データをテキストから抽出
 */
function extractMeasurementsFromText(text: string): Array<{
  container_no: string;
  A?: number;
  B?: number;
  C?: number;
  D?: number;
  E?: number;
  F?: number;
  G?: number;
  H?: number;
  I?: number;
  J?: number;
}> {
  console.log('=== 寸法測定データ抽出開始 ===');
  const measurements: Array<{
    container_no: string;
    A?: number; B?: number; C?: number; D?: number; E?: number;
    F?: number; G?: number; H?: number; I?: number; J?: number;
  }> = [];
  
  try {
    // 表形式データのパターンを検索
    const lines = text.split('\n');
    let inMeasurementTable = false;
    let headerFound = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // 寸法測定表のヘッダーを検出
      if (line.includes('容器') && line.includes('A') && line.includes('B')) {
        headerFound = true;
        inMeasurementTable = true;
        console.log('寸法測定表ヘッダー検出:', line);
        continue;
      }
      
      // 測定データ行を処理
      if (inMeasurementTable && headerFound) {
        // 空行や非データ行で表終了を検出
        if (!line || line.length < 5) {
          inMeasurementTable = false;
          continue;
        }
        
        // 容器番号を含む行を検出
        const containerMatch = line.match(/(\d{6}|\d{5})/); // 5-6桁の数字
        if (containerMatch) {
          const containerNo = containerMatch[1];
          
          // 同じ行または次の行から A～J の測定値を抽出
          const measurementData: any = { container_no: containerNo };
          
          // 数値パターンを検索（小数点以下2桁まで）
          const numberPattern = /(\d+\.?\d*)/g;
          const numbers = line.match(numberPattern) || [];
          
          // 最初の数字は容器番号なのでスキップ
          const dimensionKeys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
          for (let j = 1; j < numbers.length && j <= dimensionKeys.length; j++) {
            const value = parseFloat(numbers[j]);
            if (!isNaN(value) && value > 0) {
              measurementData[dimensionKeys[j-1]] = value;
            }
          }
          
          // 有効な測定データがある場合のみ追加
          if (Object.keys(measurementData).length > 1) {
            measurements.push(measurementData);
            console.log('測定データ抽出:', containerNo, Object.keys(measurementData).length - 1, '項目');
          }
        }
      }
    }
    
    console.log('寸法測定データ抽出完了:', measurements.length, '容器');
    return measurements;
    
  } catch (error) {
    console.error('寸法測定データ抽出エラー:', error);
    return [];
  }
}

/**
 * 画像をOCR処理用に最適化（高速化）
 */
async function optimizeImageForOCR(fileBuffer: Buffer, mimeType: string): Promise<Buffer> {
  try {
    // PDFの場合はそのまま返す
    if (mimeType === 'application/pdf') {
      return fileBuffer;
    }

    // 画像の場合は最適化を検討
    // 現在は簡易実装：サイズが大きい場合のみ警告
    const fileSizeMB = fileBuffer.length / (1024 * 1024);
    
    if (fileSizeMB > 10) {
      console.warn(`大きな画像ファイル: ${fileSizeMB.toFixed(1)}MB - 処理時間が長くなる可能性があります`);
    }
    
    // 将来的にはSharpライブラリなどで画像リサイズを実装可能
    // 現在はそのまま返す
    return fileBuffer;
    
  } catch (error) {
    console.error('画像最適化エラー:', error);
    return fileBuffer; // エラー時は元のファイルを返す
  }
}

/**
 * バウンディングボックス付きOCR処理（新機能）
 * フェーズ2で追加
 */
export async function extractStructuredDataWithBoundingBoxes(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  fileType: FileType
): Promise<{
  structuredData: StructuredData;
  boundingBoxes: import('@/lib/types/ocr').FieldBoundingBox[];
}> {
  const startTime = Date.now();
  
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    // ファイル形式の確認
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }

    // 画像サイズの最適化
    const optimizedBuffer = await optimizeImageForOCR(fileBuffer, mimeType);
    
    // Gemini Vision APIに送信するためのデータ準備
    const imagePart = {
      inlineData: {
        data: optimizedBuffer.toString('base64'),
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
    console.log('バウンディングボックス付きOCR処理完了:', processingTime, 'ms');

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
      ...(parsed.data || parsed),
      confidence_score: (parsed.data?.confidence_score || parsed.confidence_score) || 0.7,
      extraction_timestamp: new Date().toISOString(),
      extracted_text: structuredResponse,
    };
    
    const boundingBoxes: import('@/lib/types/ocr').FieldBoundingBox[] = parsed.bounding_boxes || [];
    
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
    console.log('フォールバック: バウンディングボックスなしで処理');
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

/**
 * バウンディングボックス要求を含むプロンプト生成
 */
function getFastExtractionPromptWithBoundingBox(fileType: FileType): string {
  const basePrompt = getFastExtractionPrompt(fileType);
  
  return `
${basePrompt}

## 追加要件: バウンディングボックス情報

抽出した各フィールドについて、画像上の位置座標を正規化座標（0.0～1.0）で返してください。

出力JSON形式を以下のように拡張：

{
  "data": {
    // 既存のフィールド（上記と同じ）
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

**座標の定義**:
- x: 左上隅のX座標（画像幅に対する比率）
- y: 左上隅のY座標（画像高さに対する比率）
- width: ボックスの幅（画像幅に対する比率）
- height: ボックスの高さ（画像高さに対する比率）
`;
}
