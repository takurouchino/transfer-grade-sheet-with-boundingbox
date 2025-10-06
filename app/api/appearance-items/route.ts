import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 外観検査項目の一覧取得
export async function GET(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const standardId = searchParams.get('standard_id');

    if (!standardId) {
      return NextResponse.json(
        { error: 'standard_id パラメータが必要です' },
        { status: 400 }
      );
    }

    // 外観検査項目を取得（display_order順）
    const { data, error } = await supabase
      .from('appearance_inspection_items')
      .select('*')
      .eq('acceptance_standard_id', standardId)
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (error) {
      console.error('外観検査項目取得エラー:', error);
      return NextResponse.json(
        { error: '外観検査項目の取得に失敗しました' },
        { status: 500 }
      );
    }

    return NextResponse.json({ items: data || [] });

  } catch (error) {
    console.error('外観検査項目API エラー:', error);
    return NextResponse.json(
      { error: '外観検査項目API エラー' },
      { status: 500 }
    );
  }
}

// 新規外観検査項目の作成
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
    const {
      acceptance_standard_id,
      code,
      name,
      criteria,
      display_order
    } = body;

    // 必須項目チェック
    if (!acceptance_standard_id || !code || !name) {
      return NextResponse.json(
        { error: 'acceptance_standard_id, code, name は必須です' },
        { status: 400 }
      );
    }

    // 外観検査項目を作成
    const { data, error } = await supabase
      .from('appearance_inspection_items')
      .insert({
        acceptance_standard_id,
        code,
        name,
        criteria: criteria || null,
        display_order: display_order ?? 0
      })
      .select()
      .single();

    if (error) {
      console.error('外観検査項目作成エラー:', error);
      return NextResponse.json(
        { error: '外観検査項目の作成に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '外観検査項目が作成されました',
      item: data
    }, { status: 201 });

  } catch (error) {
    console.error('外観検査項目作成API エラー:', error);
    return NextResponse.json(
      { error: '外観検査項目作成中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
