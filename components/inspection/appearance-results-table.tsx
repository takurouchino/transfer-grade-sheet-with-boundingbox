"use client";

import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { MessageSquare, CheckCircle, XCircle, AlertTriangle, Edit2 } from 'lucide-react';
import { ContainerOCRConfidence, CONFIDENCE_COLORS } from '@/lib/types/ocr-confidence';
import { calculateContainerConfidence } from '@/lib/utils/ocr-confidence-calculator';

interface AppearanceInspectionItem {
  id: string;
  code: string;
  name: string;
  criteria: string | null;
  display_order: number;
}

interface AppearanceResult {
  id: string;
  container_no: string;
  inspection_item_id: string;
  result: string | null;
  is_pass: boolean | null;
  ocr_confidence: number | null;
  manually_corrected: boolean;
}

interface AppearanceResultsTableProps {
  appearanceItems: AppearanceInspectionItem[];
  appearanceResults: AppearanceResult[];
  onValueChange: (resultId: string, value: string, isPass: boolean | null) => void;
  onFeedbackClick: (resultId: string) => void;
}

export function AppearanceResultsTable({
  appearanceItems,
  appearanceResults,
  onValueChange,
  onFeedbackClick
}: AppearanceResultsTableProps) {

  const [containerConfidences, setContainerConfidences] = useState<Map<string, ContainerOCRConfidence>>(new Map());

  // 容器番号のユニークリストを取得
  const containerNos = Array.from(
    new Set(appearanceResults.map(r => r.container_no))
  ).sort();

  // 各容器の信頼度を計算
  useEffect(() => {
    const confidenceMap = new Map<string, ContainerOCRConfidence>();
    
    containerNos.forEach(containerNo => {
      const containerAppearanceResults = appearanceResults.filter(r => r.container_no === containerNo);
      
      // 簡易的な信頼度計算（寸法測定データがない場合）
      const confidence = calculateContainerConfidence(
        containerNo,
        [],
        containerAppearanceResults as any
      );
      
      confidenceMap.set(containerNo, confidence);
    });
    
    setContainerConfidences(confidenceMap);
  }, [appearanceResults]); // containerNosを依存配列から削除して無限ループを防止

  // 特定の容器・検査項目の結果を取得
  const getResult = (containerNo: string, itemId: string): AppearanceResult | null => {
    return appearanceResults.find(
      r => r.container_no === containerNo && r.inspection_item_id === itemId
    ) || null;
  };

  // 容器の総合判定
  const getContainerJudgment = (containerNo: string): 'pass' | 'fail' | 'partial' => {
    const results = appearanceResults.filter(r => r.container_no === containerNo);
    
    if (results.length === 0) return 'partial';
    
    const hasFailure = results.some(r => r.is_pass === false);
    const allPass = results.every(r => r.is_pass === true);
    const hasUninspected = results.some(r => r.is_pass === null);
    
    if (hasFailure) return 'fail';
    if (allPass && !hasUninspected) return 'pass';
    return 'partial';
  };

  // セルの背景色
  const getCellBackground = (isPass: boolean | null): string => {
    if (isPass === true) {
      return 'bg-green-50 text-green-800';  // 合格
    } else if (isPass === false) {
      return 'bg-red-50 text-red-800';  // 不合格
    } else if (isPass === null) {
      return 'bg-gray-50 text-gray-600';  // 未検査
    }
    return '';
  };

  // 結果の表示テキスト
  const getResultText = (isPass: boolean | null): string => {
    if (isPass === true) return '合格';
    if (isPass === false) return '不合格';
    return '未検査';
  };

  // 信頼度バッジ
  const ConfidenceBadge = ({ confidence }: { confidence: ContainerOCRConfidence }) => {
    const colors = CONFIDENCE_COLORS[confidence.status];
    
    return (
      <div className="flex flex-col items-center gap-1">
        <Badge
          style={{
            backgroundColor: colors.bg,
            color: colors.text,
            borderColor: colors.border
          }}
          className="text-xs"
        >
          {confidence.status === 'high' && '✓ 高'}
          {confidence.status === 'medium' && '⚠ 中'}
          {confidence.status === 'low' && '✗ 低'}
        </Badge>
        <span className="text-xs text-gray-500">
          {(confidence.overall_confidence * 100).toFixed(0)}%
        </span>
      </div>
    );
  };

  if (appearanceItems.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        外観検査項目が設定されていません
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* テーブル */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-gray-300 text-sm">
          {/* ヘッダー */}
          <thead className="bg-gray-100">
            <tr>
              <th className="border border-gray-300 px-3 py-2 text-center font-medium sticky left-0 bg-gray-100 z-10" style={{ minWidth: '100px' }}>
                容器No
              </th>
              {appearanceItems.map((item) => (
                <th
                  key={item.id}
                  className="border border-gray-300 px-3 py-2 text-center font-medium"
                  style={{ minWidth: '120px' }}
                >
                  <div className="flex flex-col items-center gap-1">
                    <span className="font-bold text-purple-700">{item.name}</span>
                    {item.criteria && (
                      <span className="text-xs text-gray-500 font-normal">{item.criteria}</span>
                    )}
                  </div>
                </th>
              ))}
              <th className="border border-gray-300 px-3 py-2 text-center font-medium" style={{ minWidth: '80px' }}>
                判定
              </th>
              <th className="border border-gray-300 px-3 py-2 text-center font-medium" style={{ minWidth: '80px' }}>
                信頼度
              </th>
            </tr>
          </thead>

          {/* ボディ */}
          <tbody>
            {containerNos.map((containerNo) => {
              const judgment = getContainerJudgment(containerNo);
              const confidence = containerConfidences.get(containerNo);

              return (
                <tr key={containerNo} className="hover:bg-gray-50">
                  {/* 容器No */}
                  <td className="border border-gray-300 px-3 py-2 text-center font-medium sticky left-0 bg-white z-10">
                    {containerNo}
                  </td>

                  {/* 各検査項目の結果 */}
                  {appearanceItems.map((item) => {
                    const result = getResult(containerNo, item.id);
                    const cellBg = result ? getCellBackground(result.is_pass) : '';

                    return (
                      <td
                        key={item.id}
                        className={`border border-gray-300 px-2 py-2 text-center ${cellBg}`}
                      >
                        {result ? (
                          <div className="flex items-center justify-center gap-1">
                            <Select
                              value={getResultText(result.is_pass)}
                              onValueChange={(value) => {
                                let isPass: boolean | null;
                                if (value === '合格') isPass = true;
                                else if (value === '不合格') isPass = false;
                                else isPass = null;
                                
                                onValueChange(result.id, value, isPass);
                              }}
                            >
                              <SelectTrigger className={`h-8 w-24 ${cellBg}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="合格">合格</SelectItem>
                                <SelectItem value="不合格">不合格</SelectItem>
                                <SelectItem value="未検査">未検査</SelectItem>
                              </SelectContent>
                            </Select>
                            {result.manually_corrected && (
                              <Edit2 className="h-3 w-3 text-blue-600" title="手動修正済み" />
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                    );
                  })}

                  {/* 判定 */}
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    {judgment === 'pass' && (
                      <CheckCircle className="h-6 w-6 text-green-600 mx-auto" />
                    )}
                    {judgment === 'fail' && (
                      <XCircle className="h-6 w-6 text-red-600 mx-auto" />
                    )}
                    {judgment === 'partial' && (
                      <AlertTriangle className="h-6 w-6 text-yellow-600 mx-auto" />
                    )}
                  </td>

                  {/* 信頼度 */}
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    {confidence && <ConfidenceBadge confidence={confidence} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* サマリー */}
      <div className="flex items-center gap-6 text-sm">
        <div className="flex items-center gap-2">
          <span className="font-medium">総容器数:</span>
          <span>{containerNos.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <span>合格: {containerNos.filter(c => getContainerJudgment(c) === 'pass').length}</span>
        </div>
        <div className="flex items-center gap-2">
          <XCircle className="h-4 w-4 text-red-600" />
          <span>不合格: {containerNos.filter(c => getContainerJudgment(c) === 'fail').length}</span>
        </div>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-yellow-600" />
          <span>未検査あり: {containerNos.filter(c => getContainerJudgment(c) === 'partial').length}</span>
        </div>
      </div>

      {/* 凡例 */}
      <div className="flex items-center gap-6 text-xs text-gray-600">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-50 border border-green-200"></div>
          <span>合格</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-50 border border-red-200"></div>
          <span>不合格</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-gray-50 border border-gray-200"></div>
          <span>未検査</span>
        </div>
        <div className="flex items-center gap-2">
          <Edit2 className="h-3 w-3 text-blue-600" />
          <span>手動修正済み</span>
        </div>
      </div>
    </div>
  );
}
