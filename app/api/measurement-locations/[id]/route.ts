import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 測定箇所の詳細取得
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const resolvedParams = await params;
    const { data, error } = await supabase
      .from('measurement_locations')
      .select('*')
      .eq('id', resolvedParams.id)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: '測定箇所が見つかりません' },
        { status: 404 }
      );
    }

    return NextResponse.json({ location: data });

  } catch (error) {
    console.error('測定箇所取得エラー:', error);
    return NextResponse.json(
      { error: '測定箇所の取得に失敗しました' },
      { status: 500 }
    );
  }
}

// 測定箇所の更新
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const resolvedParams = await params;
    const body = await request.json();
    
    // 更新可能なフィールドのみ抽出
    const updateData: any = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.method !== undefined) updateData.method = body.method;
    if (body.tolerance !== undefined) updateData.tolerance = body.tolerance;
    if (body.range !== undefined) updateData.range = body.range;
    if (body.frequency !== undefined) updateData.frequency = body.frequency;
    if (body.display_order !== undefined) updateData.display_order = body.display_order;
    if (body.is_active !== undefined) updateData.is_active = body.is_active;

    const { data, error } = await supabase
      .from('measurement_locations')
      .update(updateData)
      .eq('id', resolvedParams.id)
      .select()
      .single();

    if (error) {
      console.error('測定箇所更新エラー:', error);
      return NextResponse.json(
        { error: '測定箇所の更新に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '測定箇所が更新されました',
      location: data
    });

  } catch (error) {
    console.error('測定箇所更新API エラー:', error);
    return NextResponse.json(
      { error: '測定箇所更新中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

// 測定箇所の削除（論理削除）
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const resolvedParams = await params;
    
    // 論理削除（is_activeをfalseに）
    const { data, error } = await supabase
      .from('measurement_locations')
      .update({ is_active: false })
      .eq('id', resolvedParams.id)
      .select()
      .single();

    if (error) {
      console.error('測定箇所削除エラー:', error);
      return NextResponse.json(
        { error: '測定箇所の削除に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '測定箇所が削除されました',
      location: data
    });

  } catch (error) {
    console.error('測定箇所削除API エラー:', error);
    return NextResponse.json(
      { error: '測定箇所削除中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
