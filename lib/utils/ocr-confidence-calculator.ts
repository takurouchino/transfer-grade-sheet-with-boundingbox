/**
 * OCR信頼度計算ユーティリティ
 */

import {
  ContainerOCRConfidence,
  InspectionRecordConfidenceSummary,
  ConfidenceStatus,
  CONFIDENCE_THRESHOLDS,
  DimensionResultWithConfidence,
  AppearanceResultWithConfidence
} from '@/lib/types/ocr-confidence';

/**
 * 配列の平均値を計算
 */
function average(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, val) => acc + val, 0);
  return sum / values.length;
}

/**
 * 信頼度からステータスを判定
 */
export function getConfidenceStatus(confidence: number): ConfidenceStatus {
  if (confidence >= CONFIDENCE_THRESHOLDS.HIGH) {
    return 'high';
  } else if (confidence >= CONFIDENCE_THRESHOLDS.MEDIUM) {
    return 'medium';
  } else {
    return 'low';
  }
}

/**
 * 容器ごとのOCR信頼度を計算
 */
export function calculateContainerConfidence(
  containerNo: string,
  dimensionResults: DimensionResultWithConfidence[],
  appearanceResults: AppearanceResultWithConfidence[]
): ContainerOCRConfidence {
  // 寸法測定の信頼度を計算
  const dimensionConfidences = dimensionResults
    .filter(r => r.container_no === containerNo)
    .map(r => r.ocr_confidence)
    .filter((c): c is number => c !== null && c !== undefined);
  
  const dimensionConfidence = dimensionConfidences.length > 0 
    ? average(dimensionConfidences) 
    : 0;

  // 外観検査の信頼度を計算
  const appearanceConfidences = appearanceResults
    .filter(r => r.container_no === containerNo)
    .map(r => r.ocr_confidence)
    .filter((c): c is number => c !== null && c !== undefined);
  
  const appearanceConfidence = appearanceConfidences.length > 0 
    ? average(appearanceConfidences) 
    : 0;

  // 総合信頼度を計算（両方のデータがある場合は平均、片方だけの場合はその値）
  let overallConfidence: number;
  if (dimensionConfidences.length > 0 && appearanceConfidences.length > 0) {
    overallConfidence = (dimensionConfidence + appearanceConfidence) / 2;
  } else if (dimensionConfidences.length > 0) {
    overallConfidence = dimensionConfidence;
  } else if (appearanceConfidences.length > 0) {
    overallConfidence = appearanceConfidence;
  } else {
    overallConfidence = 0;
  }

  // ステータス判定
  const status = getConfidenceStatus(overallConfidence);

  // 警告メッセージ生成
  const warnings: string[] = [];
  
  if (status === 'low') {
    warnings.push('OCR信頼度が低いため、手動確認を推奨します');
  }
  
  if (dimensionConfidence > 0 && dimensionConfidence < CONFIDENCE_THRESHOLDS.MEDIUM) {
    warnings.push(`寸法測定値の信頼度が低い (${(dimensionConfidence * 100).toFixed(0)}%)`);
  }
  
  if (appearanceConfidence > 0 && appearanceConfidence < CONFIDENCE_THRESHOLDS.MEDIUM) {
    warnings.push(`外観検査結果の信頼度が低い (${(appearanceConfidence * 100).toFixed(0)}%)`);
  }

  // フィールドごとの信頼度マップを作成
  const fieldConfidences: { [field_name: string]: number } = {};
  
  dimensionResults
    .filter(r => r.container_no === containerNo)
    .forEach(r => {
      if (r.measurement_location_code && r.ocr_confidence !== null) {
        fieldConfidences[`measurement_${r.measurement_location_code}`] = r.ocr_confidence;
      }
    });
  
  appearanceResults
    .filter(r => r.container_no === containerNo)
    .forEach(r => {
      if (r.inspection_item_code && r.ocr_confidence !== null) {
        fieldConfidences[`appearance_${r.inspection_item_code}`] = r.ocr_confidence;
      }
    });

  return {
    container_no: containerNo,
    overall_confidence: overallConfidence,
    dimension_confidence: dimensionConfidence,
    appearance_confidence: appearanceConfidence,
    field_confidences: fieldConfidences,
    status: status,
    warnings: warnings
  };
}

/**
 * 検査記録全体のOCR信頼度サマリーを計算
 */
export function calculateInspectionRecordConfidenceSummary(
  inspectionRecordId: string,
  dimensionResults: DimensionResultWithConfidence[],
  appearanceResults: AppearanceResultWithConfidence[]
): InspectionRecordConfidenceSummary {
  // ユニークな容器番号を取得
  const containerNos = new Set<string>();
  dimensionResults.forEach(r => containerNos.add(r.container_no));
  appearanceResults.forEach(r => containerNos.add(r.container_no));
  
  const containerNoArray = Array.from(containerNos).sort();

  // 各容器の信頼度を計算
  const containers = containerNoArray.map(containerNo =>
    calculateContainerConfidence(containerNo, dimensionResults, appearanceResults)
  );

  // 全体の平均信頼度を計算
  const overallConfidence = containers.length > 0
    ? average(containers.map(c => c.overall_confidence))
    : 0;

  // 全体のステータス判定
  const overallStatus = getConfidenceStatus(overallConfidence);

  // ステータスごとのカウント
  const highConfidenceCount = containers.filter(c => c.status === 'high').length;
  const mediumConfidenceCount = containers.filter(c => c.status === 'medium').length;
  const lowConfidenceCount = containers.filter(c => c.status === 'low').length;

  // 全体の警告を集約
  const warnings: string[] = [];
  if (lowConfidenceCount > 0) {
    warnings.push(`${lowConfidenceCount}個の容器で信頼度が低いため、手動確認が必要です`);
  }
  if (overallConfidence < CONFIDENCE_THRESHOLDS.MEDIUM) {
    warnings.push('検査記録全体の信頼度が低いため、慎重な確認が必要です');
  }

  return {
    inspection_record_id: inspectionRecordId,
    total_containers: containers.length,
    containers: containers,
    overall_confidence: overallConfidence,
    overall_status: overallStatus,
    high_confidence_count: highConfidenceCount,
    medium_confidence_count: mediumConfidenceCount,
    low_confidence_count: lowConfidenceCount,
    warnings: warnings
  };
}

/**
 * 信頼度ステータスに応じた表示ラベルを取得
 */
export function getConfidenceLabel(status: ConfidenceStatus): string {
  switch (status) {
    case 'high':
      return '高信頼度';
    case 'medium':
      return '要確認';
    case 'low':
      return '要修正';
    default:
      return '不明';
  }
}

/**
 * 信頼度を百分率文字列で取得
 */
export function formatConfidencePercentage(confidence: number): string {
  return `${(confidence * 100).toFixed(0)}%`;
}

/**
 * 信頼度ステータスに応じたアイコンを取得
 */
export function getConfidenceIcon(status: ConfidenceStatus): string {
  switch (status) {
    case 'high':
      return '✓';  // チェックマーク
    case 'medium':
      return '⚠';  // 警告
    case 'low':
      return '✗';  // バツマーク
    default:
      return '?';
  }
}
