import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 外観検査結果の一括登録・更新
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

    // 合否判定を自動設定
    const enrichedResults = results.map((result: any) => {
      const isPass = result.result === '合格' || result.result === '○';
      
      return {
        inspection_record_id,
        container_no: result.container_no,
        inspection_item_id: result.inspection_item_id,
        result: result.result,
        is_pass: isPass,
        ocr_confidence: result.ocr_confidence || null,
        manually_corrected: result.manually_corrected || false,
        feedback_log: result.feedback_log || null
      };
    });

    // upsert（存在すれば更新、なければ挿入）
    const { data, error } = await supabase
      .from('appearance_inspection_results')
      .upsert(enrichedResults, {
        onConflict: 'inspection_record_id,container_no,inspection_item_id'
      })
      .select();

    if (error) {
      console.error('外観検査結果一括登録エラー:', error);
      return NextResponse.json(
        { error: '外観検査結果の一括登録に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '外観検査結果が保存されました',
      results: data,
      count: data?.length || 0
    }, { status: 201 });

  } catch (error) {
    console.error('外観検査結果一括登録API エラー:', error);
    return NextResponse.json(
      { error: '外観検査結果一括登録中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
