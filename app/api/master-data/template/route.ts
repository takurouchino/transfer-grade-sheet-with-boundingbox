import { NextRequest, NextResponse } from 'next/server';

// CSVテンプレートのダウンロード
export async function GET(request: NextRequest) {
  try {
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

    // CSV生成（BOM付き）
    let csv = '\uFEFF'; // BOM for Excel
    csv += headers.join(',') + '\n';

    // サンプル行（コメント行として）
    csv += '# サンプル行（#を削除して使用してください）\n';
    csv += 'NM-810FC,DWG-810FC-001,ASM-810FC-001,A5052TD-H32,A5052BE-H112,A5052TD-H32,外径,外径測定器,12.75,13.00,0.0,-0.25,全数,内径,ノギス,999.0,1001.0,1.0,-1.0,全数,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,キズ,目視で確認可能なキズがないこと,変形,目視で確認可能な変形がないこと,塗装,塗装面に剥がれ・ムラがないこと,汚れ,表面に汚れ・異物がないこと\n';

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="master-data-template.csv"'
      }
    });

  } catch (error) {
    console.error('テンプレート生成API エラー:', error);
    return NextResponse.json(
      { error: 'テンプレート生成中にエラーが発生しました' },
      { status: 500 }
    );
  }
}
