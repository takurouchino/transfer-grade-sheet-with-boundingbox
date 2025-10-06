import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 寸法測定結果の個別更新（手動修正用）
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const resolvedParams = await params;
    const body = await request.json();

    // 測定値が更新された場合、公差チェックを再実行
    let isWithinTolerance = body.is_within_tolerance;
    
    if (body.measured_value !== undefined) {
      // 現在のレコードを取得
      const { data: current } = await supabase
        .from('dimension_measurement_results')
        .select(`
          *,
          measurement_location:measurement_locations(tolerance, range)
        `)
        .eq('id', resolvedParams.id)
        .single();

      if (current && current.measurement_location) {
        const { range, tolerance } = current.measurement_location;
        const baseValue = (range.min + range.max) / 2;
        const upperLimit = baseValue + (tolerance?.plus || 0);
        const lowerLimit = baseValue + (tolerance?.minus || 0);
        
        isWithinTolerance = body.measured_value >= lowerLimit && body.measured_value <= upperLimit;
      }
    }

    // 更新データ準備
    const updateData: any = {
      manually_corrected: true
    };
    if (body.measured_value !== undefined) updateData.measured_value = body.measured_value;
    if (isWithinTolerance !== undefined) updateData.is_within_tolerance = isWithinTolerance;
    if (body.feedback_log !== undefined) updateData.feedback_log = body.feedback_log;

    const { data, error } = await supabase
      .from('dimension_measurement_results')
      .update(updateData)
      .eq('id', resolvedParams.id)
      .select()
      .single();

    if (error) {
      console.error('寸法測定結果更新エラー:', error);
      return NextResponse.json(
        { error: '寸法測定結果の更新に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '寸法測定結果が更新されました',
      result: data
    });

  } catch (error) {
    console.error('寸法測定結果更新API エラー:', error);
    return NextResponse.json(
      { error: '寸法測定結果更新中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
