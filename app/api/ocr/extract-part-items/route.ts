/**
 * 部品情報OCR抽出API
 * ミルシートまたは材料検査成績表から部品情報を抽出し、part_item_resultsに保存
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { extractMillSheetPartItems } from '@/lib/ai/mill-sheet-part-items-ocr';
import { extractMaterialInspectionPartItems } from '@/lib/ai/material-inspection-part-items-ocr';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    const { file_id, file_type, inspection_record_id } = await request.json();

    if (!file_id || !file_type || !inspection_record_id) {
      return NextResponse.json(
        { error: 'file_id, file_type, inspection_record_id are required' },
        { status: 400 }
      );
    }

    // ファイル種別チェック
    if (file_type !== 'mill_sheet_list' && file_type !== 'material_inspection_report') {
      return NextResponse.json(
        { error: 'file_type must be mill_sheet_list or material_inspection_report' },
        { status: 400 }
      );
    }

    // ファイル情報取得
    const { data: fileData, error: fileError } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('id', file_id)
      .single();

    if (fileError || !fileData) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      );
    }

    // Supabase Storageからファイルをダウンロード
    const { data: fileBuffer, error: downloadError } = await supabase.storage
      .from('inspection-files')
      .download(fileData.storage_path);

    if (downloadError || !fileBuffer) {
      return NextResponse.json(
        { error: 'Failed to download file from storage' },
        { status: 500 }
      );
    }

    // Buffer に変換
    const buffer = Buffer.from(await fileBuffer.arrayBuffer());

    // 検査記録からproduct_gradeを取得
    const { data: record } = await supabase
      .from('acceptance_inspection_records')
      .select('product_grade')
      .eq('id', inspection_record_id)
      .single();

    if (!record?.product_grade) {
      return NextResponse.json(
        { error: 'Inspection record not found or product_grade is missing' },
        { status: 404 }
      );
    }

    // マスタデータからpart_itemsを取得
    const { data: masterData } = await supabase
      .from('acceptance_standards')
      .select(`
        id,
        part_items(
          id, 
          display_name, 
          field_key, 
          reference_value, 
          action_type,
          is_active
        )
      `)
      .eq('product_grade', record.product_grade)
      .eq('is_active', true)
      .single();

    if (!masterData || !masterData.part_items) {
      return NextResponse.json(
        { error: 'Master data or part_items not found' },
        { status: 404 }
      );
    }

    const partItems = masterData.part_items.filter((item: any) => item.is_active);

    // OCR実行
    let ocrResult;
    if (file_type === 'mill_sheet_list') {
      ocrResult = await extractMillSheetPartItems(
        buffer,
        fileData.mime_type || 'application/pdf',
        fileData.filename
      );
    } else {
      ocrResult = await extractMaterialInspectionPartItems(
        buffer,
        fileData.mime_type || 'application/pdf',
        fileData.filename
      );
    }

    // OCR結果とマスタデータをマッチング
    const matchingResults = matchPartItemsWithMaster(
      ocrResult.parts,
      partItems,
      file_type
    );

    // part_item_resultsに保存
    const savedResults = await savePartItemResults(
      inspection_record_id,
      matchingResults
    );

    return NextResponse.json({
      message: 'Part items extracted successfully',
      ocr_result: ocrResult,
      matching_results: matchingResults,
      saved_count: savedResults.length,
      saved_results: savedResults,
    });

  } catch (error: any) {
    console.error('Part items OCR extraction error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to extract part items' },
      { status: 500 }
    );
  }
}

/**
 * OCR結果とマスタデータをマッチング
 */
function matchPartItemsWithMaster(
  ocrParts: any[],
  masterPartItems: any[],
  fileType: string
): Array<{
  part_item_id: string;
  ocr_value: string | null;
  is_match: boolean | null;
  confidence: number;
  match_method: string;
}> {
  const results: Array<{
    part_item_id: string;
    ocr_value: string | null;
    is_match: boolean | null;
    confidence: number;
    match_method: string;
  }> = [];

  ocrParts.forEach((ocrPart) => {
    // 部品名で検索
    const masterPartName = masterPartItems.find(
      (item) => item.display_name === '部品名' && 
                normalizePartName(item.reference_value) === normalizePartName(ocrPart.part_name)
    );

    if (!masterPartName) {
      console.warn(`マスタに部品名が見つかりません: ${ocrPart.part_name}`);
      return;
    }

    // field_keyのプレフィックスを抽出
    const prefix = getFieldKeyPrefix(masterPartName.field_key);

    // ミルシートの場合：製造番号をマッチング
    if (fileType === 'mill_sheet_list' && ocrPart.manufacturing_no) {
      const masterPartNumber = masterPartItems.find(
        (item) => item.display_name === '部品番号' && 
                  item.field_key === `${prefix}_part_number`
      );

      if (masterPartNumber) {
        results.push({
          part_item_id: masterPartNumber.id,
          ocr_value: ocrPart.manufacturing_no,
          is_match: null, // 転記項目なので照合不要
          confidence: ocrPart.confidence || 0.85,
          match_method: 'part_name_prefix',
        });
      }
    }

    // 材料検査成績表の場合：部品番号と材質をマッチング
    if (fileType === 'material_inspection_report') {
      // 部品番号をマッチング
      if (ocrPart.part_number) {
        const masterPartNumber = masterPartItems.find(
          (item) => item.display_name === '部品番号' && 
                    item.field_key === `${prefix}_part_number`
        );

        if (masterPartNumber) {
          results.push({
            part_item_id: masterPartNumber.id,
            ocr_value: ocrPart.part_number,
            is_match: null, // 転記項目なので照合不要
            confidence: ocrPart.confidence || 0.85,
            match_method: 'part_name_prefix',
          });
        }
      }

      // 材質をマッチング
      if (ocrPart.material) {
        const masterMaterial = masterPartItems.find(
          (item) => item.display_name === '部品材質' && 
                    item.field_key === `${prefix}_part_material`
        );

        if (masterMaterial) {
          const isMatch = normalizeMaterial(masterMaterial.reference_value) === 
                          normalizeMaterial(ocrPart.material);
          
          results.push({
            part_item_id: masterMaterial.id,
            ocr_value: ocrPart.material,
            is_match: isMatch,
            confidence: ocrPart.confidence || 0.85,
            match_method: 'part_name_prefix',
          });
        }
      }
    }

    // 部品名自体もマッチング（照合項目）
    if (masterPartName.action_type === 'comparison') {
      const isMatch = normalizePartName(masterPartName.reference_value) === 
                      normalizePartName(ocrPart.part_name);
      
      results.push({
        part_item_id: masterPartName.id,
        ocr_value: ocrPart.part_name,
        is_match: isMatch,
        confidence: ocrPart.confidence || 0.85,
        match_method: 'exact_match',
      });
    }
  });

  return results;
}

/**
 * part_item_resultsテーブルに保存
 */
async function savePartItemResults(
  inspectionRecordId: string,
  matchingResults: Array<{
    part_item_id: string;
    ocr_value: string | null;
    is_match: boolean | null;
    confidence: number;
    match_method: string;
  }>
): Promise<any[]> {
  const records = matchingResults.map((result) => ({
    inspection_record_id: inspectionRecordId,
    part_item_id: result.part_item_id,
    ocr_value: result.ocr_value,
    ocr_confidence: result.confidence,
    is_match: result.is_match,
    manually_corrected: false,
    feedback_log: {
      match_method: result.match_method,
      extracted_at: new Date().toISOString(),
    },
  }));

  const { data, error } = await supabase
    .from('part_item_results')
    .upsert(records, {
      onConflict: 'inspection_record_id,part_item_id',
    })
    .select();

  if (error) {
    console.error('Failed to save part_item_results:', error);
    throw error;
  }

  return data || [];
}

/**
 * field_keyからプレフィックスを抽出
 */
function getFieldKeyPrefix(fieldKey: string): string {
  const parts = fieldKey.split('_');
  return parts.slice(0, -2).join('_');
}

/**
 * 部品名を正規化（比較用）
 */
function normalizePartName(name: string | null): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[-_]/g, '')
    .replace(/flange/gi, 'フランジ')
    .replace(/shell/gi, 'シェル')
    .replace(/cover/gi, 'カバー')
    .replace(/ring/gi, 'リング');
}

/**
 * 材質を正規化（比較用）
 */
function normalizeMaterial(material: string | null): string {
  if (!material) return '';
  return material
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[-_]/g, '');
}
