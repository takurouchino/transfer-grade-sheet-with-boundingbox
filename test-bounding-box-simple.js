/**
 * バウンディングボックス機能の技術検証用スクリプト（JavaScript版）
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');
const path = require('path');

// 環境変数からAPIキーを取得
require('dotenv').config({ path: '.env.local' });

const API_KEY = process.env.GEMINI_API_KEY;

// Geminiクライアントの初期化
const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: {
    temperature: 0.1,
    topP: 0.8,
    topK: 40,
  }
});

async function testBoundingBox() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║   バウンディングボックス機能 技術検証スクリプト              ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');
  
  // APIキーチェック
  if (!API_KEY) {
    console.error('❌ エラー: GEMINI_API_KEY 環境変数が設定されていません');
    console.log('.env.local ファイルを確認してください');
    process.exit(1);
  }
  
  console.log('✅ GEMINI_API_KEY: 設定済み\n');
  
  // テスト画像のパス
  const testImagePath = 'public/検査成績表.png';
  
  if (!fs.existsSync(testImagePath)) {
    console.error('❌ エラー: テスト画像が見つかりません');
    console.log(`パス: ${testImagePath}`);
    process.exit(1);
  }
  
  console.log(`✅ テスト画像: ${testImagePath}\n`);
  console.log('=== テスト1: プロンプトエンジニアリングによるバウンディングボックス取得 ===\n');
  
  try {
    // 画像ファイルを読み込み
    const fileBuffer = fs.readFileSync(testImagePath);
    const mimeType = 'image/png';
    
    // 画像データ準備
    const imagePart = {
      inlineData: {
        data: fileBuffer.toString('base64'),
        mimeType: mimeType,
      },
    };

    // バウンディングボックス要求を含むプロンプト
    const prompt = `
あなたは検査成績表の専門OCRシステムです。

## 指示

この検査成績表から以下の情報を抽出してください：
1. 製品グレード（材質規格）
2. 容器番号
3. 本数・数量

**重要**: 抽出した各フィールドについて、画像上の位置座標を正規化座標（0.0～1.0）で返してください。

## 出力形式

以下のJSON形式で出力してください：

{
  "data": {
    "product_grade": "抽出した製品グレード",
    "container_serial_no": "抽出した容器番号",
    "quantity": 抽出した数量
  },
  "bounding_boxes": [
    {
      "field_name": "product_grade",
      "field_value": "抽出した製品グレード",
      "bounding_box": {
        "x": 0.15,
        "y": 0.08,
        "width": 0.12,
        "height": 0.03
      }
    },
    {
      "field_name": "container_serial_no",
      "field_value": "抽出した容器番号",
      "bounding_box": {
        "x": 0.45,
        "y": 0.12,
        "width": 0.18,
        "height": 0.03
      }
    },
    {
      "field_name": "quantity",
      "field_value": 抽出した数量,
      "bounding_box": {
        "x": 0.65,
        "y": 0.15,
        "width": 0.08,
        "height": 0.03
      }
    }
  ]
}

**座標の定義**:
- x: 左上隅のX座標（画像幅に対する比率、0.0～1.0）
- y: 左上隅のY座標（画像高さに対する比率、0.0～1.0）
- width: ボックスの幅（画像幅に対する比率、0.0～1.0）
- height: ボックスの高さ（画像高さに対する比率、0.0～1.0）

**注意**:
- 座標は必ず推定して含めてください
- JSON以外の説明文は不要です
`;

    console.log('Gemini APIを呼び出し中...');
    const startTime = Date.now();
    
    // Gemini API呼び出し
    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    const rawText = response.text();
    
    const processingTime = Date.now() - startTime;
    console.log(`✅ 処理時間: ${processingTime}ms\n`);
    
    // レスポンスの表示
    console.log('--- Gemini API レスポンス ---');
    console.log(rawText);
    console.log('--- レスポンス終了 ---\n');

    // JSONパース試行
    try {
      let cleanResponse = rawText.trim();
      
      // マークダウンのコードブロックを削除
      cleanResponse = cleanResponse.replace(/```json\s*/g, '');
      cleanResponse = cleanResponse.replace(/```\s*$/g, '');
      cleanResponse = cleanResponse.replace(/```/g, '');
      cleanResponse = cleanResponse.trim();
      
      // JSONの前後にある説明文を削除
      const jsonStart = cleanResponse.indexOf('{');
      const jsonEnd = cleanResponse.lastIndexOf('}');
      
      if (jsonStart >= 0 && jsonEnd >= 0) {
        cleanResponse = cleanResponse.substring(jsonStart, jsonEnd + 1);
      }
      
      const parsed = JSON.parse(cleanResponse);
      
      console.log('\n=== ✅ JSON解析成功 ===');
      console.log('\n【抽出データ】');
      console.log(JSON.stringify(parsed.data, null, 2));
      
      if (parsed.bounding_boxes && Array.isArray(parsed.bounding_boxes)) {
        console.log(`\n【バウンディングボックス】数: ${parsed.bounding_boxes.length}`);
        
        parsed.bounding_boxes.forEach((box, index) => {
          console.log(`\n  [${index + 1}] ${box.field_name}: ${box.field_value}`);
          console.log(`      座標: x=${box.bounding_box.x}, y=${box.bounding_box.y}`);
          console.log(`      サイズ: width=${box.bounding_box.width}, height=${box.bounding_box.height}`);
        });
        
        // 検証結果の判定
        console.log('\n--- 検証結果 ---');
        
        // 座標値の妥当性チェック
        let validCoordinates = true;
        parsed.bounding_boxes.forEach((box) => {
          const { x, y, width, height } = box.bounding_box;
          if (x < 0 || x > 1 || y < 0 || y > 1 || width < 0 || width > 1 || height < 0 || height > 1) {
            validCoordinates = false;
            console.log(`❌ 座標範囲エラー: ${box.field_name} - 座標が0.0～1.0の範囲外`);
          }
          if (x + width > 1 || y + height > 1) {
            validCoordinates = false;
            console.log(`❌ 座標範囲エラー: ${box.field_name} - ボックスが画像外に出ている`);
          }
        });
        
        if (validCoordinates) {
          console.log('✅ 座標値は妥当な範囲内です');
        }
        
        // 結論
        console.log('\n╔══════════════════════════════════════════════════════════════╗');
        console.log('║   【検証結果】                                                ║');
        console.log('╚══════════════════════════════════════════════════════════════╝\n');
        
        if (parsed.bounding_boxes.length > 0 && validCoordinates) {
          console.log('✅✅✅ プロンプトによるバウンディングボックス取得: 成功 ✅✅✅\n');
          console.log('【判定】');
          console.log('  → Gemini APIはプロンプト指示に従って位置座標を推定可能');
          console.log('  → このアプローチを採用してOK');
          console.log('  → フェーズ2（バックエンド実装）に進めます\n');
        } else {
          console.log('❌ プロンプトによるバウンディングボックス取得: 失敗\n');
          console.log('【判定】');
          console.log('  → 代替アプローチ（Cloud Vision API併用）を検討\n');
        }
        
      } else {
        console.log('❌ バウンディングボックスが含まれていません');
      }
      
    } catch (parseError) {
      console.error('\n=== ❌ JSON解析エラー ===');
      console.error(parseError.message);
      console.log('\n代替アプローチが必要です。');
    }
    
  } catch (error) {
    console.error('❌ テスト実行エラー:', error.message);
    process.exit(1);
  }
  
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║   技術検証完了                                                ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');
}

// スクリプト実行
testBoundingBox().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

