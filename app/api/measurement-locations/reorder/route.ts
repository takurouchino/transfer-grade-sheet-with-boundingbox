import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 測定箇所の並び替え
export async function POST(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    // 管理者権限チェック
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return NextResponse.json(
        { error: '管理者権限が必要です' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { locations } = body; // [{ id: 'xxx', display_order: 1 }, ...]

    if (!locations || !Array.isArray(locations)) {
      return NextResponse.json(
        { error: 'locations配列が必要です' },
        { status: 400 }
      );
    }

    // 各測定箇所のdisplay_orderを更新
    const updatePromises = locations.map((location: any) =>
      supabase
        .from('measurement_locations')
        .update({ display_order: location.display_order })
        .eq('id', location.id)
    );

    const results = await Promise.all(updatePromises);

    // エラーチェック
    const errors = results.filter(r => r.error);
    if (errors.length > 0) {
      console.error('並び替えエラー:', errors);
      return NextResponse.json(
        { error: '並び替えに失敗しました' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '測定箇所の並び順が更新されました',
      updated_count: locations.length
    });

  } catch (error) {
    console.error('並び替えAPI エラー:', error);
    return NextResponse.json(
      { error: '並び替え中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
