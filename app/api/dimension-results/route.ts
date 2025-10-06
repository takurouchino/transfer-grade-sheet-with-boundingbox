import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 寸法測定結果の取得
export async function GET(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const recordId = searchParams.get('record_id');

    if (!recordId) {
      return NextResponse.json(
        { error: 'record_id パラメータが必要です' },
        { status: 400 }
      );
    }

    // 寸法測定結果を測定箇所情報と共に取得
    const { data, error } = await supabase
      .from('dimension_measurement_results')
      .select(`
        *,
        measurement_location:measurement_locations(
          code,
          name,
          method,
          tolerance,
          range,
          frequency,
          display_order
        )
      `)
      .eq('inspection_record_id', recordId)
      .order('container_no', { ascending: true });

    if (error) {
      console.error('寸法測定結果取得エラー:', error);
      return NextResponse.json(
        { error: '寸法測定結果の取得に失敗しました' },
        { status: 500 }
      );
    }

    return NextResponse.json({ results: data || [] });

  } catch (error) {
    console.error('寸法測定結果API エラー:', error);
    return NextResponse.json(
      { error: '寸法測定結果API エラー' },
      { status: 500 }
    );
  }
}
