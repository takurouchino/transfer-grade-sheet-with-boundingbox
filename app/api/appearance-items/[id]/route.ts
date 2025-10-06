import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 外観検査項目の詳細取得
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
      .from('appearance_inspection_items')
      .select('*')
      .eq('id', resolvedParams.id)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: '外観検査項目が見つかりません' },
        { status: 404 }
      );
    }

    return NextResponse.json({ item: data });

  } catch (error) {
    console.error('外観検査項目取得エラー:', error);
    return NextResponse.json(
      { error: '外観検査項目の取得に失敗しました' },
      { status: 500 }
    );
  }
}

// 外観検査項目の更新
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
    if (body.criteria !== undefined) updateData.criteria = body.criteria;
    if (body.display_order !== undefined) updateData.display_order = body.display_order;
    if (body.is_active !== undefined) updateData.is_active = body.is_active;

    const { data, error } = await supabase
      .from('appearance_inspection_items')
      .update(updateData)
      .eq('id', resolvedParams.id)
      .select()
      .single();

    if (error) {
      console.error('外観検査項目更新エラー:', error);
      return NextResponse.json(
        { error: '外観検査項目の更新に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '外観検査項目が更新されました',
      item: data
    });

  } catch (error) {
    console.error('外観検査項目更新API エラー:', error);
    return NextResponse.json(
      { error: '外観検査項目更新中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

// 外観検査項目の削除（論理削除）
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
    
    // 論理削除
    const { data, error } = await supabase
      .from('appearance_inspection_items')
      .update({ is_active: false })
      .eq('id', resolvedParams.id)
      .select()
      .single();

    if (error) {
      console.error('外観検査項目削除エラー:', error);
      return NextResponse.json(
        { error: '外観検査項目の削除に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: '外観検査項目が削除されました',
      item: data
    });

  } catch (error) {
    console.error('外観検査項目削除API エラー:', error);
    return NextResponse.json(
      { error: '外観検査項目削除中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
