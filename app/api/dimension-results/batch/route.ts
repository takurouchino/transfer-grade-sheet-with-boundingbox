import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 寸法測定結果の一括登録・更新
export async function POST(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const body = await request.json();
    const { inspection_record_id, results } = body;

    // 必須項目チェック
    if (!inspection_record_id || !results || !Array.isArray(results)) {
      return NextResponse.json(
        { error: 'inspection_record_id と results配列が必要です' },
        { status: 400 }
      );
    }

    // 公差チェック関数
    const checkTolerance = (value: number, range: any, tolerance: any): boolean => {
      if (!range || !range.min || !range.max) return true;
      
      const baseValue = (range.min + range.max) / 2;
      const upperLimit = baseValue + (tolerance?.plus || 0);
      const lowerLimit = baseValue + (tolerance?.minus || 0);
      
      return value >= lowerLimit && value <= upperLimit;
    };

    // 各結果に公差チェックを実施
    const enrichedResults = await Promise.all(
      results.map(async (result: any) => {
        // 測定箇所情報を取得
        const { data: location } = await supabase
          .from('measurement_locations')
          .select('tolerance, range')
          .eq('id', result.measurement_location_id)
          .single();

        const isWithinTolerance = result.measured_value !== null && result.measured_value !== undefined
          ? checkTolerance(result.measured_value, location?.range, location?.tolerance)
          : null;

        return {
          inspection_record_id,
          container_no: result.container_no,
          measurement_location_id: result.measurement_location_id,
          measured_value: result.measured_value,
          is_within_tolerance: isWithinTolerance,
          ocr_confidence: result.ocr_confidence || null,
          manually_corrected: result.manually_corrected || false,
          feedback_log: result.feedback_log || null
        };
      })
    );

    // upsert（存在すれば更新、なければ挿入）
    const { data, error } = await supabase
      .from('dimension_measurement_results')
      .upsert(enrichedResults, {
        onConflict: 'inspection_record_id,container_no,measurement_location_id'
      })
      .select();

    if (error) {
      console.error('寸法測定結果一括登録エラー:', error);
      return NextResponse.json(
        { error: '寸法測定結果の一括登録に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    // 検査記録の集計を更新
    await updateInspectionRecordSummary(supabase, inspection_record_id);

    return NextResponse.json({
      message: '寸法測定結果が保存されました',
      results: data,
      count: data?.length || 0
    }, { status: 201 });

  } catch (error) {
    console.error('寸法測定結果一括登録API エラー:', error);
    return NextResponse.json(
      { error: '寸法測定結果一括登録中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

// 検査記録のサマリー更新
async function updateInspectionRecordSummary(supabase: any, recordId: string) {
  try {
    // 各容器の判定結果を集計
    const { data: results } = await supabase
      .from('dimension_measurement_results')
      .select('container_no, is_within_tolerance')
      .eq('inspection_record_id', recordId);

    if (!results) return;

    // 容器ごとに集計
    const containerMap = new Map<string, boolean>();
    results.forEach((r: any) => {
      if (!containerMap.has(r.container_no)) {
        containerMap.set(r.container_no, true);
      }
      // 1つでも不合格があれば、その容器は不合格
      if (r.is_within_tolerance === false) {
        containerMap.set(r.container_no, false);
      }
    });

    const totalContainers = containerMap.size;
    const passedContainers = Array.from(containerMap.values()).filter(v => v === true).length;
    const failedContainers = totalContainers - passedContainers;

    // 検査記録を更新
    await supabase
      .from('acceptance_inspection_records')
      .update({
        total_containers: totalContainers,
        passed_containers: passedContainers,
        failed_containers: failedContainers,
        overall_pass_fail: failedContainers === 0
      })
      .eq('id', recordId);

  } catch (error) {
    console.error('サマリー更新エラー:', error);
  }
}
