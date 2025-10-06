/**
 * 検査記録のOCR信頼度取得API
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { calculateInspectionRecordConfidenceSummary } from '@/lib/utils/ocr-confidence-calculator';
import { DimensionResultWithConfidence, AppearanceResultWithConfidence } from '@/lib/types/ocr-confidence';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const recordId = (await params).id;

    // 寸法測定結果を取得（測定箇所情報も含む）
    const { data: dimensionResults, error: dimensionError } = await supabase
      .from('dimension_measurement_results')
      .select(`
        *,
        measurement_locations!inner(code, name)
      `)
      .eq('inspection_record_id', recordId);

    if (dimensionError) {
      console.error('寸法測定結果取得エラー:', dimensionError);
      return NextResponse.json(
        { error: '寸法測定結果の取得に失敗しました' },
        { status: 500 }
      );
    }

    // 外観検査結果を取得（検査項目情報も含む）
    const { data: appearanceResults, error: appearanceError } = await supabase
      .from('appearance_inspection_results')
      .select(`
        *,
        appearance_inspection_items!inner(code, name)
      `)
      .eq('inspection_record_id', recordId);

    if (appearanceError) {
      console.error('外観検査結果取得エラー:', appearanceError);
      return NextResponse.json(
        { error: '外観検査結果の取得に失敗しました' },
        { status: 500 }
      );
    }

    // データ整形
    const formattedDimensionResults: DimensionResultWithConfidence[] = (dimensionResults || []).map((r: any) => ({
      id: r.id,
      inspection_record_id: r.inspection_record_id,
      container_no: r.container_no,
      measurement_location_id: r.measurement_location_id,
      measurement_location_code: r.measurement_locations?.code,
      measurement_location_name: r.measurement_locations?.name,
      measured_value: r.measured_value,
      is_within_tolerance: r.is_within_tolerance,
      ocr_confidence: r.ocr_confidence,
      manually_corrected: r.manually_corrected,
      feedback_log: r.feedback_log,
      created_at: r.created_at,
      updated_at: r.updated_at
    }));

    const formattedAppearanceResults: AppearanceResultWithConfidence[] = (appearanceResults || []).map((r: any) => ({
      id: r.id,
      inspection_record_id: r.inspection_record_id,
      container_no: r.container_no,
      inspection_item_id: r.inspection_item_id,
      inspection_item_code: r.appearance_inspection_items?.code,
      inspection_item_name: r.appearance_inspection_items?.name,
      result: r.result,
      is_pass: r.is_pass,
      ocr_confidence: r.ocr_confidence,
      manually_corrected: r.manually_corrected,
      feedback_log: r.feedback_log,
      created_at: r.created_at,
      updated_at: r.updated_at
    }));

    // 信頼度サマリーを計算
    const summary = calculateInspectionRecordConfidenceSummary(
      recordId,
      formattedDimensionResults,
      formattedAppearanceResults
    );

    console.log('信頼度サマリー計算完了:', {
      record_id: recordId,
      total_containers: summary.total_containers,
      overall_confidence: summary.overall_confidence,
      overall_status: summary.overall_status,
      high_count: summary.high_confidence_count,
      medium_count: summary.medium_confidence_count,
      low_count: summary.low_confidence_count
    });

    return NextResponse.json(summary);

  } catch (error) {
    console.error('信頼度計算API エラー:', error);
    return NextResponse.json(
      {
        error: '信頼度計算中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
