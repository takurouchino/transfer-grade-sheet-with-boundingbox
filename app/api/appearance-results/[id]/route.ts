import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 外観検査結果の個別更新（手動修正用）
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

    // 結果が変更された場合、合否判定を更新
    let isPass = body.is_pass;
    if (body.result !== undefined) {
      isPass = body.result === '合格' || body.result === '○';
    }

    // 更新データ準備
    const updateData: any = {
      manually_corrected: true
    };
    if (body.result !== undefined) updateData.result = body.result;
    if (isPass !== undefined) updateData.is_pass = isPass;
    if (body.feedback_log !== undefined) updateData.feedback_log = body.feedback_log;

    const { data, error } = await supabase
      .from('appearance_inspection_results')
      .update(updateData)
      .eq('id', resolvedParams.id)
      .select()
      .single();

    if (error) {
      console.error('外観検査結果更新エラー:', error);
      return NextResponse.json(
        { error: '外観検査結果の更新に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '外観検査結果が更新されました',
      result: data
    });

  } catch (error) {
    console.error('外観検査結果更新API エラー:', error);
    return NextResponse.json(
      { error: '外観検査結果更新中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
