/**
 * 文字列類似度計算ユーティリティ
 * 重複していた文字列類似度計算ロジックを統合
 */

/**
 * 文字列類似度計算（簡易版）
 * レーベンシュタイン距離を使用した類似度計算
 */
export function calculateStringSimilarity(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;
  
  if (longer.length === 0) return 1.0;
  
  const distance = levenshteinDistance(longer, shorter);
  return (longer.length - distance) / longer.length;
}

/**
 * レーベンシュタイン距離計算
 * 2つの文字列間の編集距離を計算
 */
export function levenshteinDistance(str1: string, str2: string): number {
  const matrix = [];
  
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[str2.length][str1.length];
}

/**
 * 正規化された文字列の類似度計算
 * 大文字小文字、空白を正規化してから類似度を計算
 */
export function calculateNormalizedSimilarity(str1: string, str2: string): number {
  const normalized1 = str1.toLowerCase().trim().replace(/\s+/g, '');
  const normalized2 = str2.toLowerCase().trim().replace(/\s+/g, '');
  
  return calculateStringSimilarity(normalized1, normalized2);
}

/**
 * 部分一致の場合の信頼度計算
 * OCR結果とマスタデータの部分一致時の信頼度を計算
 */
export function calculatePartialMatchConfidence(ocrValue: string, masterValue: string): number {
  const similarity = calculateNormalizedSimilarity(ocrValue, masterValue);
  return Math.max(0.1, similarity);
}
