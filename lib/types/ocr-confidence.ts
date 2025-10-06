/**
 * OCR信頼度判定の型定義
 */

// 信頼度判定基準
export const CONFIDENCE_THRESHOLDS = {
  HIGH: 0.8,    // 0.8以上: 高信頼度（緑色）
  MEDIUM: 0.5,  // 0.5～0.8: 中信頼度（黄色）
  LOW: 0.0      // 0.5未満: 低信頼度（赤色）
} as const;

// 信頼度ステータス
export type ConfidenceStatus = 'high' | 'medium' | 'low';

// 容器ごとのOCR信頼度
export interface ContainerOCRConfidence {
  container_no: string;
  overall_confidence: number;        // 総合信頼度 (0.0～1.0)
  dimension_confidence: number;      // 寸法測定の平均信頼度
  appearance_confidence: number;     // 外観検査の平均信頼度
  field_confidences: {
    [field_name: string]: number;    // 各フィールドごとの信頼度
  };
  status: ConfidenceStatus;          // 判定結果
  warnings: string[];                // 警告メッセージ
}

// 寸法測定結果の型（信頼度付き）
export interface DimensionResultWithConfidence {
  id: string;
  inspection_record_id: string;
  container_no: string;
  measurement_location_id: string;
  measurement_location_code?: string;  // 測定箇所コード（A, B, C, ...）
  measurement_location_name?: string;  // 測定箇所名
  measured_value: number | null;
  is_within_tolerance: boolean | null;
  ocr_confidence: number | null;
  manually_corrected: boolean;
  feedback_log: any;
  created_at: string;
  updated_at: string;
}

// 外観検査結果の型（信頼度付き）
export interface AppearanceResultWithConfidence {
  id: string;
  inspection_record_id: string;
  container_no: string;
  inspection_item_id: string;
  inspection_item_code?: string;       // 検査項目コード（A1, A2, ...）
  inspection_item_name?: string;       // 検査項目名
  result: string | null;
  is_pass: boolean | null;
  ocr_confidence: number | null;
  manually_corrected: boolean;
  feedback_log: any;
  created_at: string;
  updated_at: string;
}

// 信頼度サマリー（検査記録全体）
export interface InspectionRecordConfidenceSummary {
  inspection_record_id: string;
  total_containers: number;
  containers: ContainerOCRConfidence[];
  overall_confidence: number;           // 全体の平均信頼度
  overall_status: ConfidenceStatus;     // 全体の判定
  high_confidence_count: number;        // 高信頼度の容器数
  medium_confidence_count: number;      // 中信頼度の容器数
  low_confidence_count: number;         // 低信頼度の容器数
  warnings: string[];                   // 全体の警告
}

// 信頼度の色設定
export const CONFIDENCE_COLORS = {
  high: {
    bg: '#D1FAE5',      // 緑色背景
    text: '#059669',    // 濃い緑テキスト
    border: '#10B981'   // 緑ボーダー
  },
  medium: {
    bg: '#FEF3C7',      // 黄色背景
    text: '#D97706',    // 濃い黄テキスト
    border: '#F59E0B'   // 黄ボーダー
  },
  low: {
    bg: '#FEE2E2',      // 赤色背景
    text: '#DC2626',    // 濃い赤テキスト
    border: '#EF4444'   // 赤ボーダー
  }
} as const;

// 信頼度ラベル
export const CONFIDENCE_LABELS = {
  high: '高信頼度',
  medium: '要確認',
  low: '要修正'
} as const;
