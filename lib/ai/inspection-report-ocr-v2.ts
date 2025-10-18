/**
 * 検査成績表OCR v2.0
 * 動的プロンプト対応版
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { generateInspectionReportPrompt, generateGenericInspectionPrompt } from './dynamic-ocr-prompt-generator';
import { FieldBoundingBox } from '@/lib/types/ocr';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: {
    temperature: 0.1,
    topP: 0.8,
    topK: 40,
  }
});

export interface InspectionReportDataV2 {
  // 基本情報
  product_grade: string;
  container_no_start: string;
  container_no_end: string;
  quantity: number;
  dimension_drawing: string;
  assembly_drawing: string;
  
  // 全容器共通の検査結果
  ndt_result: string;
  appearance_result: string;
  color_tone_result: string;
  
  // 測定箇所の詳細情報
  measurement_details?: Record<string, {
    method?: string;
    tolerance_plus?: number;
    tolerance_minus?: number;
    reference_value?: number;
  }>;
  
  // 容器ごとのデータ
  containers: Array<{
    container_no: string;
    ndt_result?: string; // 容器ごとの非破壊検査結果
    appearance_result?: string; // 容器ごとの外観検査結果
    color_tone_result?: string; // 容器ごとの色調検査結果
    measurements: Record<string, number | null>; // { "A": 12.87, "B": 1000.0, ... }
    appearance: Record<string, string>; // { "A1": "合格", "A2": "合格", ... }
  }>;
  
  // 信頼度
  confidence: {
    product_grade: number;
    container_no: number;
    dimension_drawing: number;
    measurements: number;
    appearance: number;
  };
  
  // バウンディングボックス情報（追加）
  bounding_boxes?: FieldBoundingBox[];
  
  // メタ情報
  extraction_timestamp: string;
  raw_text: string;
}

/**
 * 検査成績表からデータを抽出（動的プロンプト版）
 */
export async function extractInspectionReportDataV2(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  masterData?: {
    product_grade: string;
    measurement_locations: Array<{
      code: string;
      name: string;
      method?: string;
      range?: { min: number; max: number };
      tolerance?: { plus: number; minus: number };
    }>;
    appearance_items: Array<{
      code: string;
      name: string;
      criteria?: string;
    }>;
  }
): Promise<InspectionReportDataV2> {
  const startTime = Date.now();
  
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }

    // 画像データ準備
    const imagePart = {
      inlineData: {
        data: fileBuffer.toString('base64'),
        mimeType: mimeType,
      },
    };

    // プロンプト生成（マスタデータの有無で分岐）
    const prompt = masterData 
      ? generateInspectionReportPrompt({
          productGrade: masterData.product_grade,
          measurementLocations: masterData.measurement_locations,
          appearanceItems: masterData.appearance_items
        })
      : generateGenericInspectionPrompt();

    console.log('OCR処理開始:', fileName);
    console.log('測定箇所数:', masterData?.measurement_locations.length || '未定義');
    console.log('外観検査項目数:', masterData?.appearance_items.length || '未定義');

    // Gemini API呼び出し
    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    const rawText = response.text();

    const processingTime = Date.now() - startTime;
    console.log('OCR処理完了:', processingTime, 'ms');

    // JSONパース（マークダウン記法対応）
    let cleanResponse = rawText.trim();
    
    // マークダウンのコードブロックを削除
    cleanResponse = cleanResponse.replace(/```json\s*/g, '');
    cleanResponse = cleanResponse.replace(/```\s*$/g, '');
    cleanResponse = cleanResponse.replace(/```/g, '');
    cleanResponse = cleanResponse.trim();
    
    // JSONの前後にある説明文を削除
    const jsonStart = cleanResponse.indexOf('{');
    const jsonEnd = cleanResponse.lastIndexOf('}');
    
    if (jsonStart >= 0 && jsonEnd >= 0) {
      cleanResponse = cleanResponse.substring(jsonStart, jsonEnd + 1);
    }
    
    console.log('クリーンアップ後のJSON文字列（最初の500文字）:', cleanResponse.substring(0, 500));
    console.log('JSON文字列の長さ:', cleanResponse.length);

    let parsedData: any;
    try {
      parsedData = JSON.parse(cleanResponse);
    } catch (parseError) {
      console.error('JSONパースエラー:', parseError);
      console.error('パース失敗したJSON（全文）:', cleanResponse);
      
      // エラー位置周辺のテキストを表示
      if (parseError instanceof SyntaxError && parseError.message.includes('position')) {
        const match = parseError.message.match(/position (\d+)/);
        if (match) {
          const pos = parseInt(match[1]);
          const start = Math.max(0, pos - 100);
          const end = Math.min(cleanResponse.length, pos + 100);
          console.error('エラー位置周辺:', cleanResponse.substring(start, end));
          console.error('エラー位置マーク:', ' '.repeat(Math.min(pos - start, 100)) + '^');
        }
      }
      
      throw new Error('OCR結果のJSON解析に失敗しました。プロンプトを簡素化してください。');
    }

    // バウンディングボックス情報の抽出と検証
    const boundingBoxes: FieldBoundingBox[] = [];
    if (parsedData.bounding_boxes && Array.isArray(parsedData.bounding_boxes)) {
      console.log('バウンディングボックス検出:', parsedData.bounding_boxes.length, '個');
      
      for (const box of parsedData.bounding_boxes) {
        try {
          if (box.field_name && box.bounding_box) {
            // 座標の検証（0.0～1.0の範囲内）
            const bb = box.bounding_box;
            if (
              typeof bb.x === 'number' && bb.x >= 0 && bb.x <= 1 &&
              typeof bb.y === 'number' && bb.y >= 0 && bb.y <= 1 &&
              typeof bb.width === 'number' && bb.width >= 0 && bb.width <= 1 &&
              typeof bb.height === 'number' && bb.height >= 0 && bb.height <= 1
            ) {
              boundingBoxes.push({
                field_name: box.field_name,
                field_value: box.field_value,
                bounding_box: {
                  x: bb.x,
                  y: bb.y,
                  width: bb.width,
                  height: bb.height,
                  confidence: bb.confidence
                }
              });
            } else {
              console.warn('無効な座標値:', box.field_name, bb);
            }
          }
        } catch (error) {
          console.warn('バウンディングボックス処理エラー:', box, error);
        }
      }
    } else {
      console.log('バウンディングボックス情報なし');
    }

    // データ検証と整形
    const validatedData: InspectionReportDataV2 = {
      product_grade: parsedData.product_grade || '',
      container_no_start: parsedData.container_no_start || '',
      container_no_end: parsedData.container_no_end || '',
      quantity: parseInt(parsedData.quantity) || 0,
      dimension_drawing: parsedData.dimension_drawing || '',
      assembly_drawing: parsedData.assembly_drawing || '',
      ndt_result: parsedData.ndt_result || '',
      appearance_result: parsedData.appearance_result || '',
      color_tone_result: parsedData.color_tone_result || '',
      containers: parsedData.containers || [],
      confidence: parsedData.confidence || {
        product_grade: 0.8,
        container_no: 0.8,
        dimension_drawing: 0.8,
        measurements: 0.8,
        appearance: 0.8
      },
      bounding_boxes: boundingBoxes.length > 0 ? boundingBoxes : undefined,
      extraction_timestamp: new Date().toISOString(),
      raw_text: rawText
    };

    console.log('最終的なバウンディングボックス数:', validatedData.bounding_boxes?.length || 0);

    return validatedData;

  } catch (error) {
    console.error('OCR抽出エラー:', error);
    
    throw new Error(
      error instanceof Error ? error.message : 'OCR処理中にエラーが発生しました'
    );
  }
}

/**
 * 検査記録IDからマスタデータを取得してOCR実行
 * 検査記録は既にマスタと紐付いている前提
 */
export async function extractWithInspectionRecord(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  inspectionRecordId: string,
  supabase: any
): Promise<InspectionReportDataV2> {
  
  // 検査記録からマスタデータを取得
  const { data: record } = await supabase
    .from('acceptance_inspection_records')
    .select('product_grade')
    .eq('id', inspectionRecordId)
    .single();

  if (!record?.product_grade) {
    throw new Error('検査記録にグレード情報がありません');
  }

  // マスタデータ取得
  const { data: standard } = await supabase
    .from('acceptance_standards')
    .select(`
      product_grade,
      measurement_locations!inner(*),
      appearance_inspection_items!inner(*)
    `)
    .eq('product_grade', record.product_grade)
    .eq('is_active', true)
    .single();

  if (!standard) {
    throw new Error(`グレード ${record.product_grade} のマスタデータが見つかりません`);
  }

  // 測定箇所をソート
  const sortedLocations = (standard.measurement_locations || [])
    .filter((l: any) => l.is_active)
    .sort((a: any, b: any) => a.display_order - b.display_order);

  // 外観検査項目をソート
  const sortedItems = (standard.appearance_inspection_items || [])
    .filter((i: any) => i.is_active)
    .sort((a: any, b: any) => a.display_order - b.display_order);

  console.log('検査記録に紐づくマスタデータを使用:', {
    product_grade: standard.product_grade,
    measurement_locations: sortedLocations.length,
    appearance_items: sortedItems.length
  });

  // OCR実行
  return await extractInspectionReportDataV2(
    fileBuffer,
    mimeType,
    fileName,
    {
      product_grade: standard.product_grade,
      measurement_locations: sortedLocations,
      appearance_items: sortedItems
    }
  );
}
