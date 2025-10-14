import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { MaterialMatchingResult, MatchingStatus } from '@/lib/types/matching-status';

interface MaterialMatchingRequest {
  work_number?: string;              // 作業番号（材料検査成績表から）
  material_specification?: string;   // 材質規格（材料検査成績表から）
  inspection_record_id?: string;     // 検査記録ID
  manufacturing_no?: string;         // 検査記録表の製造番号
  material_grade?: string;           // 検査成績表の材質
  parts?: Array<{                    // 部品情報（新機能）
    part_name: string;
    part_number: string;
    material: string;
  }>;
}

// 材質照合API（作業番号による照合ロジック）
export async function POST(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    const body: MaterialMatchingRequest = await request.json();
    const { 
      work_number, 
      material_specification, 
      inspection_record_id,
      manufacturing_no, 
      material_grade,
      parts 
    } = body;

    // 材質照合ロジック（作業番号・部品名による照合）
    let workNumberMatch = false;
    let materialSpecMatch = false;
    let partMatches: Array<{part_name: string, part_number: string, material: string, match: boolean}> = [];
    let matchDetails = '';
    let matchedRecord = null;

    // 1. 作業番号による照合：材料検査成績表の作業番号と検査記録表の製造番号の一致確認
    if (work_number && manufacturing_no) {
      workNumberMatch = work_number === manufacturing_no;
      matchDetails += `作業番号照合: ${workNumberMatch ? '一致' : '不一致'} (材料:${work_number} vs 検査:${manufacturing_no})\n`;
    }

    // 2. 材質規格照合：材料検査成績表の規格と検査成績表の材質の一致確認
    if (material_specification && material_grade) {
      materialSpecMatch = material_specification === material_grade;
      matchDetails += `材質規格照合: ${materialSpecMatch ? '一致' : '不一致'} (材料:${material_specification} vs 検査:${material_grade})\n`;
    }

    // 3. 部品情報による照合（新機能）
    if (parts && Array.isArray(parts) && parts.length > 0) {
      matchDetails += `\n部品情報照合:\n`;
      
      for (const part of parts) {
        const partName = part.part_name?.toLowerCase() || '';
        const partNumber = part.part_number;
        const material = part.material;
        
        // 部品名に基づく照合ロジック
        let partMatch = false;
        let matchReason = '';
        
        if (partName.includes('shell') || partName.includes('シェル')) {
          // シェルの場合：製造番号と材質の照合
          if (partNumber && manufacturing_no && partNumber === manufacturing_no) {
            partMatch = true;
            matchReason = '製造番号一致';
          }
          if (material && material_grade && material === material_grade) {
            partMatch = true;
            matchReason += matchReason ? ' + 材質一致' : '材質一致';
          }
        } else if (partName.includes('flange') || partName.includes('フランジ')) {
          // フランジの場合：製造番号の照合
          if (partNumber && manufacturing_no && partNumber === manufacturing_no) {
            partMatch = true;
            matchReason = '製造番号一致';
          }
        } else if (partName.includes('cover') || partName.includes('カバー')) {
          // カバーリングの場合：製造番号の照合
          if (partNumber && manufacturing_no && partNumber === manufacturing_no) {
            partMatch = true;
            matchReason = '製造番号一致';
          }
        }
        
        partMatches.push({
          part_name: part.part_name,
          part_number: partNumber,
          material: material,
          match: partMatch
        });
        
        matchDetails += `- ${part.part_name}: ${partMatch ? '一致' : '不一致'} (${matchReason || '照合基準なし'})\n`;
      }
    }

    // 4. 検査記録の取得（参考情報として）
    if (inspection_record_id) {
      const { data: record, error: recordError } = await supabase
        .from('acceptance_inspection_records')
        .select('*')
        .eq('id', inspection_record_id)
        .single();

      if (!recordError && record) {
        matchedRecord = record;
      }
    }

    // 5. 総合判定（部品情報も考慮）
    const hasPartMatches = partMatches.length > 0 && partMatches.some(p => p.match);
    const overallMatch = workNumberMatch && materialSpecMatch && (hasPartMatches || partMatches.length === 0);
    
    if (!work_number && !material_specification) {
      matchDetails += '\n作業番号と材質規格の情報が不足しています';
    } else if (!manufacturing_no && !material_grade) {
      matchDetails += '\n検査記録の製造番号と材質の情報が不足しています';
    } else {
      matchDetails += `\n総合判定: ${overallMatch ? '照合成功' : '照合失敗'}`;
      if (overallMatch) {
        matchDetails += '\n材料検査成績表と検査記録表の情報が一致しています';
      } else {
        matchDetails += '\n材料検査成績表と検査記録表の情報に不一致があります';
      }
    }

    // 6. 照合ステータスの決定（部品情報も考慮）
    let matchingStatus: MatchingStatus;
    if (overallMatch) {
      matchingStatus = 'completed';
    } else if (workNumberMatch || materialSpecMatch || hasPartMatches) {
      matchingStatus = 'partial';
    } else if (!work_number || !material_specification) {
      matchingStatus = 'pending';
    } else {
      matchingStatus = 'failed';
    }

    // 7. 結果をデータベースに記録（材料検査成績表テーブルを更新）
    if (work_number) {
      const { error: updateError } = await supabase
        .from('material_inspection_reports')
        .update({
          manufacturing_no: work_number,
          product_spec: material_specification,
          parts_data: parts, // 部品情報も保存
          updated_at: new Date().toISOString(),
        } as any)
        .eq('manufacturing_no', work_number);

      if (updateError) {
        console.error('材料検査成績表更新エラー:', updateError);
      }
    }

    // 監査ログの記録
    await supabase
      .from('audit_logs')
      .insert({
        user_id: user.id,
        action: 'material_matching_by_work_number_and_parts',
        table_name: 'material_inspection_reports',
        new_values: {
          work_number,
          material_specification,
          manufacturing_no,
          material_grade,
          parts,
          work_number_match: workNumberMatch,
          material_spec_match: materialSpecMatch,
          part_matches: partMatches,
          overall_match: overallMatch,
          match_details: matchDetails,
        },
      });

    const result: MaterialMatchingResult = {
      work_number_match: workNumberMatch,
      material_spec_match: materialSpecMatch,
      overall_match: overallMatch,
      match_details: matchDetails,
      matching_status: matchingStatus,
      matched_record_id: matchedRecord?.id,
      timestamp: new Date().toISOString(),
    };

    return NextResponse.json({
      ...result,
      matched_record: matchedRecord,
      matching_data: {
        work_number,
        material_specification,
        manufacturing_no,
        material_grade,
        parts,
        part_matches: partMatches,
      },
    });

  } catch (error) {
    console.error('材質照合API エラー:', error);
    return NextResponse.json(
      {
        error: '材質照合中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
