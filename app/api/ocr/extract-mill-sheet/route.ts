/**
 * ミルシート専用OCR抽出API
 * 部品情報（部品名と製造番号）の抽出に特化
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { extractStructuredDataDirectly } from '@/lib/ai/gemini-client';

export async function POST(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const body = await request.json();
    const { file_ids, record_id } = body;

    // 検査記録IDは必須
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

        console.log('ミルシート専用OCR処理開始:', file.filename);

        // ミルシート専用OCR処理実行
        const ocrResult = await extractStructuredDataDirectly(
          buffer,
          file.mime_type || 'application/pdf',
          file.filename,
          'mill_sheet_list'  // 明示的にミルシート用の処理を指定
        );

        console.log('ミルシートOCR結果:', {
          product_grade: ocrResult.product_grade,
          parts_count: ocrResult.parts?.length || 0,
          parts: ocrResult.parts
        });

        // OCR結果をファイルテーブルに保存
        await supabase
          .from('uploaded_files')
          .update({
            ocr_extracted_data: ocrResult as any,
            ocr_confidence_score: ocrResult.confidence_score || 0.7,
            ocr_processing_status: 'completed'
          })
          .eq('id', fileId);

        results.push({
          file_id: fileId,
          filename: file.filename,
          ocr_result: ocrResult,
          status: 'success'
        });

        // 部品情報をpart_item_resultsテーブルに保存
        if (ocrResult.parts && Array.isArray(ocrResult.parts)) {
          await saveMillSheetPartsToDatabase(supabase, record_id, ocrResult.parts);
        }

      } catch (error) {
        console.error('ミルシートOCR処理エラー:', error);
        results.push({
          file_id: fileId,
          error: error instanceof Error ? error.message : 'Unknown error',
          status: 'error'
        });
      }
    }

    return NextResponse.json({
      success: true,
      results,
      message: 'ミルシートOCR処理が完了しました'
    });

  } catch (error) {
    console.error('ミルシートOCR API エラー:', error);
    return NextResponse.json(
      { error: 'ミルシートOCR処理中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

/**
 * ミルシートから抽出した部品情報をデータベースに保存
 */
async function saveMillSheetPartsToDatabase(
  supabase: any,
  recordId: string,
  parts: Array<{ part_name: string; manufacturing_no: string }>
) {
  try {
    console.log('ミルシート部品情報をデータベースに保存開始:', parts.length, '件');

    // 検査記録に紐づく部品マスタを取得
    const { data: partItems, error: partError } = await supabase
      .from('part_items')
      .select('*')
      .eq('is_active', true)
      .in('field_key', ['part_name', 'part_number']);

    if (partError) {
      console.error('部品マスタ取得エラー:', partError);
      return;
    }

    console.log('取得した部品マスタ:', partItems?.length || 0, '件');

    // 各抽出部品を処理
    for (const part of parts) {
      if (!part.part_name || !part.manufacturing_no) {
        console.log('スキップ: 部品名または製造番号が不足', part);
        continue;
      }

      // 部品名の正規化
      const normalizedPartName = normalizePartName(part.part_name);
      console.log('正規化された部品名:', normalizedPartName);

      // 部品名マスタを検索
      const partNameItem = partItems?.find((item: any) => 
        item.field_key === 'part_name' && 
        normalizePartName(item.reference_value) === normalizedPartName
      );

      if (!partNameItem) {
        console.log('部品名マスタが見つかりません:', normalizedPartName);
        continue;
      }

      // 部品番号マスタを検索
      const partNumberItem = partItems?.find((item: any) => 
        item.field_key === 'part_number'
      );

      if (!partNumberItem) {
        console.log('部品番号マスタが見つかりません');
        continue;
      }

      // part_item_resultsに保存
      const { error: upsertError } = await supabase
        .from('part_item_results')
        .upsert({
          inspection_record_id: recordId,
          part_item_id: partNumberItem.id,
          ocr_value: part.manufacturing_no,
          confidence_score: 0.9,
          manually_corrected: false
        }, {
          onConflict: 'inspection_record_id,part_item_id'
        });

      if (upsertError) {
        console.error('部品番号保存エラー:', upsertError);
      } else {
        console.log('部品番号保存成功:', part.manufacturing_no);
      }
    }

    console.log('ミルシート部品情報保存完了');

  } catch (error) {
    console.error('ミルシート部品情報保存エラー:', error);
  }
}

/**
 * 部品名を正規化（大文字小文字、スペース、ハイフンを統一）
 */
function normalizePartName(partName: string): string {
  return partName
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/-/g, '')
    .trim();
}
