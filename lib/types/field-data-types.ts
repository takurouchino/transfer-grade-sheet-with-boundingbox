/**
 * フィールドのデータ型とメタデータ定義
 */

export type FieldDataType = 'string' | 'number' | 'date' | 'boolean';
export type ActionType = 'comparison' | 'transfer' | 'judgment' | 'manual';
export type CategoryType = '基本情報' | '標準受入れ検査情報' | '検査結果';

export interface FieldMetadata {
  field_key: string;            // データベースのカラム名
  display_name: string;         // 画面表示名
  data_type: FieldDataType;     // データ型
  source_document: string;      // 読取資料
  action_type: ActionType;      // アクション区分
  category: CategoryType;       // カテゴリ
}

/**
 * 基本情報のフィールド定義
 */
export const BASIC_INFO_FIELDS: FieldMetadata[] = [
  {
    field_key: 'product_grade',
    display_name: 'グレード',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'comparison',
    category: '基本情報'
  },
  {
    field_key: 'container_no_start',
    display_name: '容器番号（開始）',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'transfer',
    category: '基本情報'
  },
  {
    field_key: 'container_no_end',
    display_name: '容器番号（終了）',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'transfer',
    category: '基本情報'
  },
  {
    field_key: 'quantity',
    display_name: '数量',
    data_type: 'number',
    source_document: '検査成績表',
    action_type: 'transfer',
    category: '基本情報'
  },
  {
    field_key: 'inspection_date',
    display_name: '検査日',
    data_type: 'date',
    source_document: '検査成績表',
    action_type: 'transfer',
    category: '基本情報'
  },
  {
    field_key: 'inspector_name',
    display_name: '検査員',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'transfer',
    category: '基本情報'
  }
];

/**
 * 標準受入れ検査情報のフィールド定義
 */
export const STANDARD_INSPECTION_INFO_FIELDS: FieldMetadata[] = [
  {
    field_key: 'dimension_drawing',
    display_name: '寸法図面番号',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'comparison',
    category: '標準受入れ検査情報'
  },
  {
    field_key: 'assembly_drawing',
    display_name: '組立部品図面番号',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'comparison',
    category: '標準受入れ検査情報'
  },
  // 注意: 以下のフィールドはacceptance_inspection_recordsテーブルに存在しない
  // 将来的にマイグレーションで追加する場合はコメントアウトを外す
  // {
  //   field_key: 'shell_manufacturing_no',
  //   display_name: 'シェル製造番号',
  //   data_type: 'string',
  //   source_document: 'ミルシート',
  //   action_type: 'transfer',
  //   category: '標準受入れ検査情報'
  // },
  // {
  //   field_key: 'shell_material',
  //   display_name: 'シェル材質',
  //   data_type: 'string',
  //   source_document: 'ミルシート',
  //   action_type: 'comparison',
  //   category: '標準受入れ検査情報'
  // },
  // {
  //   field_key: 'shell_flange_manufacturing_no',
  //   display_name: 'フランジ製造番号',
  //   data_type: 'string',
  //   source_document: 'ミルシート',
  //   action_type: 'transfer',
  //   category: '標準受入れ検査情報'
  // },
  // {
  //   field_key: 'shell_flange_material',
  //   display_name: 'フランジ材質',
  //   data_type: 'string',
  //   source_document: 'ミルシート',
  //   action_type: 'comparison',
  //   category: '標準受入れ検査情報'
  // }
];

/**
 * 検査結果のフィールド定義
 */
export const INSPECTION_RESULTS_FIELDS: FieldMetadata[] = [
  {
    field_key: 'ndt_result',
    display_name: '非破壊検査',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'judgment',
    category: '検査結果'
  },
  {
    field_key: 'appearance_result',
    display_name: '外観検査',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'judgment',
    category: '検査結果'
  },
  {
    field_key: 'color_tone_result',
    display_name: '色調検査',
    data_type: 'string',
    source_document: '検査成績表',
    action_type: 'judgment',
    category: '検査結果'
  }
];

/**
 * データ型の表示ラベルを取得
 */
export function getDataTypeLabel(dataType: FieldDataType): string {
  switch (dataType) {
    case 'string':
      return '文字列';
    case 'number':
      return '数値';
    case 'date':
      return '日付';
    case 'boolean':
      return '真偽値';
    default:
      return dataType;
  }
}

/**
 * データ型のバッジスタイルを取得
 */
export function getDataTypeBadgeStyle(dataType: FieldDataType): string {
  switch (dataType) {
    case 'string':
      return 'bg-gray-100 text-gray-700 border-gray-200';
    case 'number':
      return 'bg-blue-100 text-blue-700 border-blue-200';
    case 'date':
      return 'bg-purple-100 text-purple-700 border-purple-200';
    case 'boolean':
      return 'bg-green-100 text-green-700 border-green-200';
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200';
  }
}

/**
 * 値をデータ型に応じてフォーマット
 */
export function formatValueByDataType(value: any, dataType: FieldDataType): string {
  if (value === null || value === undefined) return '-';
  
  switch (dataType) {
    case 'string':
      return String(value);
    
    case 'number':
      // 数値をカンマ区切りでフォーマット
      return Number(value).toLocaleString('ja-JP');
    
    case 'date':
      // 日付をYYYY-MM-DD形式でフォーマット
      try {
        const date = new Date(value);
        return date.toISOString().split('T')[0];
      } catch {
        return String(value);
      }
    
    case 'boolean':
      // 真偽値を○/×で表示
      return value ? '○' : '×';
    
    default:
      return String(value);
  }
}
