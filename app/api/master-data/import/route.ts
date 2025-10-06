import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

interface CSVImportRow {
  product_grade: string;
  dimension_drawing?: string;
  assembly_drawing?: string;
  shell_material?: string;
  shell_flange_material?: string;
  cover_ring_material?: string;
  [key: string]: any; // 動的な測定箇所データ
}

// CSVデータの一括インポート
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
    const { data: csvData, mode = 'create_only' } = body; // mode: 'create_only' | 'update' | 'upsert'

    if (!csvData || !Array.isArray(csvData)) {
      return NextResponse.json(
        { error: 'data配列が必要です' },
        { status: 400 }
      );
    }

    const successRecords: any[] = [];
    const errorRecords: any[] = [];

    // 各行を処理
    for (let i = 0; i < csvData.length; i++) {
      const row: CSVImportRow = csvData[i];
      
      try {
        // 必須項目チェック
        if (!row.product_grade) {
          errorRecords.push({
            row: i + 1,
            data: row,
            error: 'product_gradeは必須です'
          });
          continue;
        }

        // 重複チェック
        const { data: existing } = await supabase
          .from('acceptance_standards')
          .select('id')
          .eq('product_grade', row.product_grade)
          .single();

        if (existing && mode === 'create_only') {
          errorRecords.push({
            row: i + 1,
            data: row,
            error: `グレード「${row.product_grade}」は既に存在します`
          });
          continue;
        }

        // 基本情報の準備
        const standardData = {
          product_grade: row.product_grade,
          standard_dimension_drawing: row.dimension_drawing || null,
          standard_assembly_drawing: row.assembly_drawing || null,
          shell_standard_material: row.shell_material || null,
          shell_flange_standard_material: row.shell_flange_material || null,
          cover_ring_standard_material: row.cover_ring_material || null,
          created_by: user.id,
          updated_by: user.id
        };

        let standardId: string;

        if (existing && (mode === 'update' || mode === 'upsert')) {
          // 更新
          const { data, error } = await supabase
            .from('acceptance_standards')
            .update({ ...standardData, updated_by: user.id })
            .eq('id', existing.id)
            .select('id')
            .single();

          if (error) throw error;
          standardId = data.id;
        } else {
          // 新規作成
          const { data, error } = await supabase
            .from('acceptance_standards')
            .insert(standardData)
            .select('id')
            .single();

          if (error) throw error;
          standardId = data.id;
        }

        // 測定箇所データの抽出と登録
        const measurementLocations = extractMeasurementLocations(row);
        if (measurementLocations.length > 0) {
          const locationsData = measurementLocations.map((loc, index) => ({
            acceptance_standard_id: standardId,
            ...loc,
            display_order: index + 1
          }));

          await supabase
            .from('measurement_locations')
            .upsert(locationsData, {
              onConflict: 'acceptance_standard_id,code'
            });
        }

        // 外観検査項目データの抽出と登録
        const appearanceItems = extractAppearanceItems(row);
        if (appearanceItems.length > 0) {
          const itemsData = appearanceItems.map((item, index) => ({
            acceptance_standard_id: standardId,
            ...item,
            display_order: index + 1
          }));

          await supabase
            .from('appearance_inspection_items')
            .upsert(itemsData, {
              onConflict: 'acceptance_standard_id,code'
            });
        }

        successRecords.push({
          row: i + 1,
          product_grade: row.product_grade,
          action: existing ? 'updated' : 'created'
        });

      } catch (error: any) {
        errorRecords.push({
          row: i + 1,
          data: row,
          error: error.message || '不明なエラー'
        });
      }
    }

    return NextResponse.json({
      message: 'インポート処理が完了しました',
      success_count: successRecords.length,
      error_count: errorRecords.length,
      success_records: successRecords,
      error_records: errorRecords
    }, { status: errorRecords.length > 0 ? 207 : 200 }); // 207 Multi-Status

  } catch (error) {
    console.error('CSVインポートAPI エラー:', error);
    return NextResponse.json(
      { error: 'CSVインポート中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

// CSVから測定箇所データを抽出
function extractMeasurementLocations(row: CSVImportRow): any[] {
  const locations: any[] = [];
  const codes = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  for (const code of codes) {
    const nameLower = `measurement_${code.toLowerCase()}_name`;
    const name = row[nameLower];
    
    if (name) {
      const minLower = `measurement_${code.toLowerCase()}_min`;
      const maxLower = `measurement_${code.toLowerCase()}_max`;
      const plusLower = `measurement_${code.toLowerCase()}_tolerance_plus`;
      const minusLower = `measurement_${code.toLowerCase()}_tolerance_minus`;
      const methodLower = `measurement_${code.toLowerCase()}_method`;
      const freqLower = `measurement_${code.toLowerCase()}_frequency`;

      locations.push({
        code,
        name,
        method: row[methodLower] || null,
        range: (row[minLower] !== undefined && row[maxLower] !== undefined) 
          ? { min: parseFloat(row[minLower]), max: parseFloat(row[maxLower]) }
          : null,
        tolerance: (row[plusLower] !== undefined && row[minusLower] !== undefined)
          ? { plus: parseFloat(row[plusLower]), minus: parseFloat(row[minusLower]) }
          : null,
        frequency: row[freqLower] || null
      });
    }
  }

  return locations;
}

// CSVから外観検査項目を抽出
function extractAppearanceItems(row: CSVImportRow): any[] {
  const items: any[] = [];

  for (let i = 1; i <= 50; i++) {
    const nameKey = `appearance_${i}_name`;
    const name = row[nameKey];
    
    if (name) {
      const criteriaKey = `appearance_${i}_criteria`;
      
      items.push({
        code: `A${i}`,
        name,
        criteria: row[criteriaKey] || null
      });
    }
  }

  return items;
}
