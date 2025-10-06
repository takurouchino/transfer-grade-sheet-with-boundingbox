import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 測定箇所の一覧取得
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

    // 測定箇所を取得（display_order順）
    const { data, error } = await supabase
      .from('measurement_locations')
      .select('*')
      .eq('acceptance_standard_id', standardId)
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (error) {
      console.error('測定箇所取得エラー:', error);
      return NextResponse.json(
        { error: '測定箇所の取得に失敗しました' },
        { status: 500 }
      );
    }

    return NextResponse.json({ locations: data || [] });

  } catch (error) {
    console.error('測定箇所API エラー:', error);
    return NextResponse.json(
      { error: '測定箇所API エラー' },
      { status: 500 }
    );
  }
}

// 新規測定箇所の作成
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
      method,
      tolerance,
      range,
      frequency,
      display_order
    } = body;

    // 必須項目チェック
    if (!acceptance_standard_id || !code || !name) {
      return NextResponse.json(
        { error: 'acceptance_standard_id, code, name は必須です' },
        { status: 400 }
      );
    }

    // 測定箇所を作成
    const { data, error } = await supabase
      .from('measurement_locations')
      .insert({
        acceptance_standard_id,
        code,
        name,
        method: method || null,
        tolerance: tolerance || null,
        range: range || null,
        frequency: frequency || null,
        display_order: display_order ?? 0
      })
      .select()
      .single();

    if (error) {
      console.error('測定箇所作成エラー:', error);
      return NextResponse.json(
        { error: '測定箇所の作成に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '測定箇所が作成されました',
      location: data
    }, { status: 201 });

  } catch (error) {
    console.error('測定箇所作成API エラー:', error);
    return NextResponse.json(
      { error: '測定箇所作成中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
