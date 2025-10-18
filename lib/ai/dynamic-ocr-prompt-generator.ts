/**
 * 動的OCRプロンプト生成
 * マスタデータに基づいて、測定箇所・外観検査項目を動的に生成
 */

interface MeasurementLocation {
  code: string;
  name: string;
  method?: string;
  range?: { min: number; max: number };
  tolerance?: { plus: number; minus: number };
}

interface AppearanceItem {
  code: string;
  name: string;
  criteria?: string;
}

interface DynamicPromptOptions {
  productGrade: string;
  measurementLocations: MeasurementLocation[];
  appearanceItems: AppearanceItem[];
}

/**
 * 検査成績表用の動的プロンプト生成
 */
export function generateInspectionReportPrompt(options: DynamicPromptOptions): string {
  const { productGrade, measurementLocations, appearanceItems } = options;

  return `
あなたは工業検査文書の専門OCRシステムです。この検査成績表から、以下の情報を正確に抽出してください。

## 製品情報
- 製品グレード: ${productGrade}

## 抽出対象項目：

### 1. 基本情報（最重要）

#### 製品グレード (product_grade)
- 材質規格（例: SUS304, SS400, A5056TE-H112, NM-810FC）
- プレート種別、規格番号
- **必ず抽出してください**

#### 容器番号（重要）
- 容器番号開始 (container_no_start) - 例: 252296
  - 単一番号の場合: その番号をそのまま記録
  - 範囲指定の場合（例: 252296-252305）: 開始番号を抽出
  - 複数列挙の場合: 最初の番号を記録
- 容器番号終了 (container_no_end) - 例: 252305
  - 範囲指定の場合: 終了番号を抽出
  - 単一番号の場合: 開始と同じ
- 数量 (quantity) - 容器の個数
  - 明示的な本数記載があれば優先
  - なければ容器番号の個数から計算

#### 図面番号（最重要）
- **寸法測定箇所指定図** (dimension_drawing)
  - 「寸法測定箇所指定図」のラベルが付いている番号
  - 例: DWG-810FC-001, LQZ-A06NC2010E-00 REV.C
  - 図面番号、改訂番号を含めて完全に抽出
  - **必ず抽出してください**
  
- **組立・部品図番号** (assembly_drawing)
  - 「組立・部品図」または「組立図」のラベルが付いている番号
  - 例: ASM-810FC-001, LQZ-A06NC2010B-00 REV.G
  - 図面番号、改訂番号を含めて完全に抽出
  - **必ず抽出してください**

### 2. 寸法測定結果（各容器ごと）

**測定箇所（${measurementLocations.length}箇所）:**
${measurementLocations.map(loc => `
- ${loc.code}: ${loc.name}${loc.method ? ` [${loc.method}]` : ''}
  ${loc.range ? `基準範囲: ${loc.range.min}～${loc.range.max}mm` : ''}
  ${loc.tolerance ? `公差: +${loc.tolerance.plus}/${loc.tolerance.minus}mm` : ''}
`).join('')}

**注意事項:**
- 各容器ごとにすべての測定箇所の値を抽出してください
- 測定値がない場合は null としてください
- 容器番号と測定値を正確に紐付けてください

### 3. 外観検査結果（各容器ごと）

**外観検査項目（${appearanceItems.length}項目）:**
${appearanceItems.map(item => `
- ${item.code}: ${item.name}
  ${item.criteria ? `基準: ${item.criteria}` : ''}
`).join('')}

**注意事項:**
- 各容器ごとにすべての外観検査項目の結果を抽出してください
- 結果は「合格」「不合格」「未検査」のいずれか
- 容器番号と検査結果を正確に紐付けてください

### 4. 検査結果（重要）
- 非破壊検査結果 (ndt_result) - 全容器共通の総合結果
- 外観検査結果 (appearance_result) - 全容器共通の総合結果
- 色調検査結果 (color_tone_result) - 全容器共通の総合結果
- **各容器ごとの検査結果も必ず抽出してください**
  - containers配列の各要素に ndt_result, appearance_result, color_tone_result を含めてください
  - 表形式で容器ごとに記載されている場合は、各容器の値を個別に抽出
  - 全容器共通の場合は、すべての容器に同じ値を設定

## 出力形式

以下のJSON形式で出力してください：

\`\`\`json
{
  "product_grade": "グレード",
  "container_no_start": "開始番号",
  "container_no_end": "終了番号",
  "quantity": 数値,
  "dimension_drawing": "寸法図面番号",
  "assembly_drawing": "組立図面番号",
  "ndt_result": "合格",
  "appearance_result": "合格",
  "color_tone_result": "合格",
  "containers": [
    {
      "container_no": "252296",
      "ndt_result": "無",
      "appearance_result": "無",
      "color_tone_result": "無",
      "measurements": {
        "A": 12.87,
        "B": 1000.0,
        "C": 238.74
      },
      "appearance": {
        "A1": "合格",
        "A2": "合格"
      }
    },
    {
      "container_no": "252297",
      "ndt_result": "無",
      "appearance_result": "無",
      "color_tone_result": "無",
      "measurements": {
        "A": 12.90,
        "B": 1000.0
      },
      "appearance": {
        "A1": "合格",
        "A2": "合格"
      }
    }
  ],
  "confidence": {
    "product_grade": 0.98,
    "container_no": 0.95,
    "dimension_drawing": 0.92,
    "measurements": 0.90,
    "appearance": 0.93
  }
}
\`\`\`

## 重要な指示：
1. **製品グレード**: 材質・規格情報を最優先で正確に抽出してください
2. **図面番号**: 
   - 寸法測定箇所指定図番号と組立・部品図番号を区別して抽出
   - ラベルを見て正確に判断
   - REV番号も含めて完全に抽出
3. **容器番号**: 
   - 単一、範囲、リストのいずれかを判定
   - container_no_start と container_no_end を正確に設定
4. **本数**: 
   - 明示的記載があれば優先
   - なければ容器番号から計算
5. **測定値の精度**: 小数点以下の桁数を正確に保持
6. **容器との紐付け**: 各容器番号とデータを正確に関連付け
7. **欠損値の扱い**: データがない場合は null を使用
8. **信頼度**: 各項目の抽出信頼度を 0.0～1.0 で評価
9. **検査結果**: 
   - 「異常」「無」「正常」「良好」「合格」「不合格」等のキーワードを正確に抽出
   - 「異常（無・有）」の場合は「無」を抽出

## 追加要件: バウンディングボックス情報

抽出した主要フィールドについて、画像上の位置座標を正規化座標（0.0～1.0）で返してください。

JSON出力に以下のフィールドを追加：

\`\`\`json
{
  // 既存のフィールド...
  
  "bounding_boxes": [
    {
      "field_name": "product_grade",
      "field_value": "NM-810FC",
      "bounding_box": {
        "x": 0.15,
        "y": 0.08,
        "width": 0.12,
        "height": 0.03
      }
    },
    {
      "field_name": "container_no_start",
      "field_value": "252296",
      "bounding_box": {
        "x": 0.45,
        "y": 0.12,
        "width": 0.08,
        "height": 0.025
      }
    }
  ]
}
\`\`\`

**座標の定義**:
- x: 左上隅のX座標（画像幅に対する比率 0.0～1.0）
- y: 左上隅のY座標（画像高さに対する比率 0.0～1.0）
- width: ボックスの幅（画像幅に対する比率 0.0～1.0）
- height: ボックスの高さ（画像高さに対する比率 0.0～1.0）

**バウンディングボックスが必要な主要フィールド**:
- product_grade（製品グレード）
- container_no_start（開始容器番号）
- container_no_end（終了容器番号）
- quantity（数量）
- dimension_drawing（寸法図面番号）
- assembly_drawing（組立図面番号）

JSON以外は出力しないでください。説明や追加コメントは不要です。
`;
}

/**
 * マスタデータ未登録時の汎用プロンプト
 */
export function generateGenericInspectionPrompt(): string {
  return `
あなたは工業検査文書の専門OCRシステムです。この検査成績表から、以下の情報を抽出してください。

## 抽出対象項目：

### 1. 基本情報（最重要）

#### 製品グレード
- 材質規格（例: SUS304, SS400, A5056TE-H112, NM-810FC）
- プレート種別、規格番号
- **必ず抽出してください**

#### 容器番号
- 容器番号開始 (container_no_start)
- 容器番号終了 (container_no_end)
- 数量 (quantity) - 明示的記載または容器番号から計算

#### 図面番号（最重要）
- **寸法測定箇所指定図** (dimension_drawing)
  - 「寸法測定箇所指定図」のラベル付き番号
  - REV番号も含めて完全に抽出
  - **必ず抽出してください**
  
- **組立・部品図番号** (assembly_drawing)
  - 「組立・部品図」または「組立図」のラベル付き番号
  - REV番号も含めて完全に抽出
  - **必ず抽出してください**

### 2. 検査結果
- 非破壊検査結果 - 「合格」「不合格」「異常（無/有）」等
- 外観検査結果 - 「合格」「不合格」「異常（無/有）」等
- 色調検査結果 - 「合格」「不合格」「異常（無/有）」等

### 3. 寸法測定結果
- 検出できる全ての測定箇所（A, B, C, ...）と測定値
- 各容器番号との紐付け
- 測定値がない場合は null

以下のJSON形式で出力してください：

\`\`\`json
{
  "product_grade": "NM-810FC",
  "container_no_start": "252296",
  "container_no_end": "252305",
  "quantity": 10,
  "dimension_drawing": "LQZ-A06NC2010E-00 REV.C",
  "assembly_drawing": "LQZ-A06NC2010B-00 REV.G",
  "ndt_result": "合格",
  "appearance_result": "合格",
  "color_tone_result": "合格",
  "detected_measurements": {
    "A": "外径",
    "B": "内径",
    "C": "高さC"
  },
  "containers": [
    {
      "container_no": "252296",
      "ndt_result": "合格",
      "appearance_result": "合格",
      "color_tone_result": "合格",
      "measurements": {
        "A": 12.87,
        "B": 1000.0,
        "C": 238.74
      }
    }
  ],
  "confidence": {
    "product_grade": 0.98,
    "container_no": 0.95,
    "dimension_drawing": 0.92,
    "measurements": 0.90,
    "appearance": 0.93
  }
}
\`\`\`

## 抽出の注意点：
- 図面番号は「寸法測定箇所指定図」と「組立・部品図」を区別して抽出
- 容器番号の範囲を正確に特定
- すべての測定値を小数点以下まで正確に抽出

## 追加要件: バウンディングボックス情報

抽出した主要フィールドについて、画像上の位置座標を正規化座標（0.0～1.0）で返してください。

出力JSONに"bounding_boxes"配列を追加し、主要フィールド（product_grade, container_no_start, container_no_end, quantity, dimension_drawing, assembly_drawing）の位置情報を含めてください。

座標形式:
- x: 左上X座標（0.0～1.0）
- y: 左上Y座標（0.0～1.0）
- width: 幅（0.0～1.0）
- height: 高さ（0.0～1.0）

JSON以外は出力しないでください。説明や追加コメントは不要です。
`;
}

/**
 * ミルシート用の動的プロンプト生成
 */
export function generateMillSheetPrompt(containerNumbers: string[]): string {
  return `
この画像はミルシート（材料証明書）です。以下の情報を抽出してください。

## 抽出対象の容器番号:
${containerNumbers.map(no => `- ${no}`).join('\n')}

## 抽出項目:
各容器番号に対して：
- シェル製造番号 (shell_no)
- シェルフランジA製造番号 (shell_flange_a_no)
- シェルフランジB製造番号 (shell_flange_b_no)
- カバーリング製造番号 (cover_ring_no)

以下のJSON形式で出力してください：

\`\`\`json
{
  "containers": [
    {
      "container_no": "252296",
      "shell_no": "製造番号",
      "shell_flange_a_no": "製造番号",
      "shell_flange_b_no": "製造番号",
      "cover_ring_no": "製造番号"
    }
  ],
  "confidence": 0.95
}
\`\`\`

JSON以外は出力しないでください。
`;
}

/**
 * 材料検査成績表用のプロンプト生成
 */
export function generateMaterialReportPrompt(manufacturingNumbers: string[]): string {
  return `
この画像は材料検査成績表です。以下の製造番号の材質情報を抽出してください。

## 対象製造番号:
${manufacturingNumbers.map(no => `- ${no}`).join('\n')}

## 抽出項目:
各製造番号に対して：
- 製品規格 (product_spec)
- 部品名 (part_name)
- 材質規格 (material_spec)

以下のJSON形式で出力してください：

\`\`\`json
{
  "materials": [
    {
      "manufacturing_no": "製造番号",
      "product_spec": "規格",
      "part_name": "部品名",
      "material_spec": "材質規格"
    }
  ],
  "confidence": 0.93
}
\`\`\`

JSON以外は出力しないでください。
`;
}

