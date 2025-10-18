/**
 * OCR抽出API v2.0
 * 動的プロンプト対応版
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { extractWithInspectionRecord, InspectionReportDataV2 } from '@/lib/ai/inspection-report-ocr-v2';

export async function POST(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const body = await request.json();
    const { file_ids, record_id } = body;

    // 検査記録IDは必須（マスタと紐付いている前提）
    if (!record_id) {
      return NextResponse.json(
        { error: 'record_id が必要です。先に検査記録を作成してマスタを選択してください。' },
        { status: 400 }
      );
    }

    if (!file_ids || !Array.isArray(file_ids) || file_ids.length === 0) {
      return NextResponse.json(
        { error: 'file_ids配列が必要です' },
        { status: 400 }
      );
    }

    const results: any[] = [];

    // 各ファイルを処理
    for (const fileId of file_ids) {
      try {
        // ファイル情報取得
        const { data: file, error: fileError } = await supabase
          .from('uploaded_files')
          .select('*')
          .eq('id', fileId)
          .single();

        if (fileError || !file) {
          console.error('ファイル取得エラー:', fileError);
          continue;
        }

        // Supabase Storageからファイル取得
        const { data: fileData, error: downloadError } = await supabase
          .storage
          .from('documents')
          .download(file.storage_path);

        if (downloadError || !fileData) {
          console.error('ファイルダウンロードエラー:', downloadError);
          continue;
        }

        // BufferArrayに変換
        const arrayBuffer = await fileData.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // OCR処理実行
        // 検査記録に紐づくマスタデータを使用して動的プロンプト生成
        console.log('検査記録に紐づくマスタデータを使用してOCR実行');
        const ocrResult = await extractWithInspectionRecord(
          buffer,
          file.mime_type || 'application/pdf',
          file.filename,
          record_id,
          supabase
        );

        // OCR結果をファイルテーブルに保存
        await supabase
          .from('uploaded_files')
          .update({
            ocr_extracted_data: ocrResult as any,
            ocr_confidence_score: calculateOverallConfidence(ocrResult.confidence),
            ocr_processing_status: 'completed'
          })
          .eq('id', fileId);

        results.push({
          file_id: fileId,
          filename: file.filename,
          ocr_result: ocrResult,
          bounding_boxes: ocrResult.bounding_boxes || [],
          status: 'success'
        });

        // OCR結果をデータベースに保存（検査記録に紐付け）
        if (ocrResult.containers) {
          await saveOCRResultsToDatabase(supabase, record_id, ocrResult);
        }

      } catch (error: any) {
        console.error('ファイル処理エラー:', fileId, error);
        results.push({
          file_id: fileId,
          error: error.message,
          status: 'error'
        });
      }
    }

    const successCount = results.filter(r => r.status === 'success').length;
    const errorCount = results.filter(r => r.status === 'error').length;

    return NextResponse.json({
      message: `OCR処理が完了しました（成功: ${successCount}件、失敗: ${errorCount}件）`,
      results,
      success_count: successCount,
      error_count: errorCount
    });

  } catch (error) {
    console.error('OCR API エラー:', error);
    return NextResponse.json(
      { error: 'OCR処理中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

/**
 * OCR結果をデータベースに保存
 * 検査記録は既にマスタと紐付いている前提
 */
async function saveOCRResultsToDatabase(
  supabase: any,
  recordId: string,
  ocrResult: InspectionReportDataV2
) {
  try {
    // 検査記録の基本情報を更新
    await supabase
      .from('acceptance_inspection_records')
      .update({
        container_no_start: ocrResult.container_no_start,
        container_no_end: ocrResult.container_no_end,
        quantity: ocrResult.quantity,
        dimension_drawing: ocrResult.dimension_drawing,
        assembly_drawing: ocrResult.assembly_drawing,
        ndt_result: ocrResult.ndt_result,
        appearance_result: ocrResult.appearance_result,
        color_tone_result: ocrResult.color_tone_result,
        ocr_status: 'completed',
        ocr_processed_at: new Date().toISOString()
      })
      .eq('id', recordId);

    // 検査記録から紐付いているマスタデータを取得
    const { data: record } = await supabase
      .from('acceptance_inspection_records')
      .select('product_grade')
      .eq('id', recordId)
      .single();

    if (!record?.product_grade) {
      throw new Error('検査記録にグレード情報がありません');
    }

    // マスタデータから測定箇所IDと外観検査項目IDを取得
    const { data: standard } = await supabase
      .from('acceptance_standards')
      .select(`
        id,
        measurement_locations!inner(id, code),
        appearance_inspection_items!inner(id, code)
      `)
      .eq('product_grade', record.product_grade)
      .single();

    if (!standard) {
      console.warn('マスタデータが見つかりません');
      return;
    }

    // 測定箇所のコードとIDのマップを作成
    const locationMap = new Map(
      standard.measurement_locations.map((l: any) => [l.code, l.id])
    );

    // 外観検査項目のコードとIDのマップを作成
    const itemMap = new Map(
      standard.appearance_inspection_items.map((i: any) => [i.code, i.id])
    );

    // 寸法測定結果を保存
    const dimensionResults: any[] = [];
    ocrResult.containers.forEach((container: any) => {
      Object.entries(container.measurements).forEach(([code, value]) => {
        const locationId = locationMap.get(code);
        if (locationId && value !== null) {
          dimensionResults.push({
            inspection_record_id: recordId,
            container_no: container.container_no,
            measurement_location_id: locationId,
            measured_value: value,
            ocr_confidence: ocrResult.confidence.measurements,
            manually_corrected: false
          });
        }
      });
    });

    if (dimensionResults.length > 0) {
      await supabase
        .from('dimension_measurement_results')
        .upsert(dimensionResults, {
          onConflict: 'inspection_record_id,container_no,measurement_location_id'
        });
    }

    // 外観検査結果を保存
    const appearanceResults: any[] = [];
    ocrResult.containers.forEach((container: any) => {
      Object.entries(container.appearance || {}).forEach(([code, result]) => {
        const itemId = itemMap.get(code);
        if (itemId) {
          appearanceResults.push({
            inspection_record_id: recordId,
            container_no: container.container_no,
            inspection_item_id: itemId,
            result: result,
            is_pass: result === '合格' || result === '○',
            ocr_confidence: ocrResult.confidence.appearance,
            manually_corrected: false
          });
        }
      });
    });

    if (appearanceResults.length > 0) {
      await supabase
        .from('appearance_inspection_results')
        .upsert(appearanceResults, {
          onConflict: 'inspection_record_id,container_no,inspection_item_id'
        });
    }

    // 容器ごとの総合検査結果を保存（新規）
    const containerInspectionResults: any[] = [];
    ocrResult.containers.forEach((container: any) => {
      containerInspectionResults.push({
        inspection_record_id: recordId,
        container_no: container.container_no,
        ndt_result: container.ndt_result || ocrResult.ndt_result || null,
        appearance_result: container.appearance_result || ocrResult.appearance_result || null,
        color_tone_result: container.color_tone_result || ocrResult.color_tone_result || null,
        ocr_confidence: ocrResult.confidence.appearance,
        manually_corrected: false
      });
    });

    if (containerInspectionResults.length > 0) {
      console.log('容器ごとの検査結果を保存:', containerInspectionResults.length, '件');
      await supabase
        .from('container_inspection_results')
        .upsert(containerInspectionResults, {
          onConflict: 'inspection_record_id,container_no'
        });
    }

    console.log('OCR結果をデータベースに保存しました');
    console.log('- 寸法測定結果:', dimensionResults.length, '件');
    console.log('- 外観検査結果:', appearanceResults.length, '件');
    console.log('- 容器検査結果:', containerInspectionResults.length, '件');

  } catch (error) {
    console.error('OCR結果保存エラー:', error);
    throw error;
  }
}

/**
 * 全体信頼度を計算
 */
function calculateOverallConfidence(confidence: any): number {
  const values = Object.values(confidence).filter(v => typeof v === 'number') as number[];
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}
