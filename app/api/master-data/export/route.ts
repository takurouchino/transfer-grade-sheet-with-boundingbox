import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// マスタデータのCSVエクスポート
export async function GET(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get('active_only') === 'true';
    const format = searchParams.get('format') || 'csv'; // 'csv' | 'json'

    // 受入規格標準書を取得
    let query = supabase
      .from('acceptance_standards')
      .select(`
        *,
        measurement_locations(*),
        appearance_inspection_items(*)
      `);

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data: standards, error } = await query.order('product_grade');

    if (error) {
      console.error('マスタデータ取得エラー:', error);
      return NextResponse.json(
        { error: 'マスタデータの取得に失敗しました' },
        { status: 500 }
      );
    }

    if (!standards || standards.length === 0) {
      return NextResponse.json(
        { error: 'エクスポートするデータがありません' },
        { status: 404 }
      );
    }

    // CSVまたはJSON形式に変換
    if (format === 'json') {
      return NextResponse.json({
        data: standards,
        count: standards.length
      });
    }

    // CSV形式に変換
    const csvData = convertToCSV(standards);
    
    return new NextResponse(csvData, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="master-data-${new Date().toISOString().split('T')[0]}.csv"`
      }
    });

  } catch (error) {
    console.error('CSVエクスポートAPI エラー:', error);
    return NextResponse.json(
      { error: 'CSVエクスポート中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

// データをCSV形式に変換
function convertToCSV(standards: any[]): string {
  // ヘッダー行を生成
  const headers = [
    'product_grade',
    'dimension_drawing',
    'assembly_drawing',
    'shell_material',
    'shell_flange_material',
    'cover_ring_material'
  ];

  // 測定箇所の列（A～Z）
  const codes = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  codes.forEach(code => {
    headers.push(
      `measurement_${code.toLowerCase()}_name`,
      `measurement_${code.toLowerCase()}_method`,
      `measurement_${code.toLowerCase()}_min`,
      `measurement_${code.toLowerCase()}_max`,
      `measurement_${code.toLowerCase()}_tolerance_plus`,
      `measurement_${code.toLowerCase()}_tolerance_minus`,
      `measurement_${code.toLowerCase()}_frequency`
    );
  });

  // 外観検査項目の列（1～10）
  for (let i = 1; i <= 10; i++) {
    headers.push(
      `appearance_${i}_name`,
      `appearance_${i}_criteria`
    );
  }

  // ヘッダー行
  let csv = '\uFEFF'; // BOM for Excel
  csv += headers.join(',') + '\n';

  // データ行
  standards.forEach(standard => {
    const row: string[] = [];
    
    // 基本情報
    row.push(escapeCSV(standard.product_grade));
    row.push(escapeCSV(standard.standard_dimension_drawing || ''));
    row.push(escapeCSV(standard.standard_assembly_drawing || ''));
    row.push(escapeCSV(standard.shell_standard_material || ''));
    row.push(escapeCSV(standard.shell_flange_standard_material || ''));
    row.push(escapeCSV(standard.cover_ring_standard_material || ''));

    // 測定箇所データ
    const locationMap = new Map(
      (standard.measurement_locations || []).map((loc: any) => [loc.code, loc])
    );

    codes.forEach(code => {
      const location = locationMap.get(code);
      if (location) {
        row.push(escapeCSV(location.name || ''));
        row.push(escapeCSV(location.method || ''));
        row.push(location.range?.min?.toString() || '');
        row.push(location.range?.max?.toString() || '');
        row.push(location.tolerance?.plus?.toString() || '');
        row.push(location.tolerance?.minus?.toString() || '');
        row.push(escapeCSV(location.frequency || ''));
      } else {
        row.push('', '', '', '', '', '', ''); // 空の列
      }
    });

    // 外観検査項目データ
    const items = standard.appearance_inspection_items || [];
    for (let i = 0; i < 10; i++) {
      if (items[i]) {
        row.push(escapeCSV(items[i].name || ''));
        row.push(escapeCSV(items[i].criteria || ''));
      } else {
        row.push('', '');
      }
    }

    csv += row.join(',') + '\n';
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="master-data-export-${new Date().toISOString().split('T')[0]}.csv"`
    }
  });

  } catch (error) {
    console.error('CSVエクスポートAPI エラー:', error);
    return NextResponse.json(
      { error: 'CSVエクスポート中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

// CSV値のエスケープ
function escapeCSV(value: string): string {
  if (!value) return '';
  
  // ダブルクォートをエスケープ
  const escaped = value.toString().replace(/"/g, '""');
  
  // カンマ、改行、ダブルクォートが含まれる場合はクォートで囲む
  if (escaped.includes(',') || escaped.includes('\n') || escaped.includes('"')) {
    return `"${escaped}"`;
  }
  
  return escaped;
}
