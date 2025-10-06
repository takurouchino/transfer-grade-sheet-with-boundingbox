/**
 * 受入検査記録表の項目分類定義
 */

export type FieldClassification = 'comparison' | 'transfer' | 'manual';

export interface FieldClassificationConfig {
  // 基本情報フィールド
  product_grade: FieldClassification;
  container_no_start: FieldClassification;
  container_no_end: FieldClassification;
  quantity: FieldClassification;
  dimension_drawing: FieldClassification;
  assembly_drawing: FieldClassification;
  inspection_date: FieldClassification;
  inspector_name: FieldClassification;
  
  // 部品情報フィールド（動的部品項目：部品名、部品番号、材質）
  part_name: FieldClassification;       // 部品名
  part_no: FieldClassification;         // 部品番号（転記項目）
  part_material: FieldClassification;   // 材質
}

// デフォルトの項目分類設定
export const DEFAULT_FIELD_CLASSIFICATION: FieldClassificationConfig = {
  // 照合項目（受入規格標準書と照合）
  product_grade: 'comparison',
  dimension_drawing: 'comparison',
  assembly_drawing: 'comparison',
  part_material: 'comparison',      // 材質は照合
  
  // 転記項目（OCRから自動転記）
  container_no_start: 'transfer',
  container_no_end: 'transfer',
  quantity: 'transfer',
  part_name: 'transfer',            // 部品名は転記
  part_no: 'transfer',              // 部品番号は転記
  
  // 自動項目（システムが自動設定）
  inspection_date: 'transfer',      // 自動項目に変更
  inspector_name: 'transfer',       // 自動項目に変更
};

// 項目分類の表示名
export const FIELD_CLASSIFICATION_LABELS = {
  comparison: '照合項目',
  transfer: '転記項目',
  manual: '手動項目'
};

// 項目分類の説明
export const FIELD_CLASSIFICATION_DESCRIPTIONS = {
  comparison: '受入規格標準書と照合される項目（編集制限あり）',
  transfer: 'OCRから自動転記される項目',
  manual: '手動で入力される項目'
};

// 項目分類の色分け
export const FIELD_CLASSIFICATION_COLORS = {
  comparison: 'bg-blue-50 text-blue-700 border-blue-200',
  transfer: 'bg-green-50 text-green-700 border-green-200',
  manual: 'bg-gray-50 text-gray-700 border-gray-200'
};

// フィールド名の日本語表示名
export const FIELD_DISPLAY_NAMES: Record<keyof FieldClassificationConfig, string> = {
  product_grade: 'グレード',
  container_no_start: '容器シリアルNo最小',
  container_no_end: '容器シリアルNo最大',
  quantity: '容器の本数',
  dimension_drawing: '寸法測定箇所指定図',
  assembly_drawing: '組立・部品図番号',
  inspection_date: '検査日',
  inspector_name: '検査員',
  // 部品情報（汎用）
  part_name: '部品名',
  part_no: '部品番号',
  part_material: '材質',
};
