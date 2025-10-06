"use client";

import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { MessageSquare, CheckCircle, XCircle, AlertTriangle, Edit2 } from 'lucide-react';
import { ContainerOCRConfidence, getConfidenceStatus, CONFIDENCE_COLORS } from '@/lib/types/ocr-confidence';
import { calculateContainerConfidence } from '@/lib/utils/ocr-confidence-calculator';

interface MeasurementLocation {
  id: string;
  code: string;
  name: string;
  method: string | null;
  tolerance: any;
  range: any;
  frequency: string | null;
  display_order: number;
}

interface DimensionResult {
  id: string;
  container_no: string;
  measurement_location_id: string;
  measured_value: number | null;
  is_within_tolerance: boolean | null;
  ocr_confidence: number | null;
  manually_corrected: boolean;
}

interface DimensionResultsTableProps {
  measurementLocations: MeasurementLocation[];
  dimensionResults: DimensionResult[];
  onValueChange: (resultId: string, value: number | null) => void;
  onFeedbackClick: (resultId: string) => void;
}

export function DimensionResultsTable({
  measurementLocations,
  dimensionResults,
  onValueChange,
  onFeedbackClick
}: DimensionResultsTableProps) {

  const [containerConfidences, setContainerConfidences] = useState<Map<string, ContainerOCRConfidence>>(new Map());

  // 容器番号のユニークリストを取得
  const containerNos = Array.from(
    new Set(dimensionResults.map(r => r.container_no))
  ).sort();

  // 各容器の信頼度を計算
  useEffect(() => {
    const confidenceMap = new Map<string, ContainerOCRConfidence>();
    
    containerNos.forEach(containerNo => {
      const containerDimensionResults = dimensionResults.filter(r => r.container_no === containerNo);
      
      // 簡易的な信頼度計算（外観検査データがない場合）
      const confidence = calculateContainerConfidence(
        containerNo,
        containerDimensionResults as any,
        []
      );
      
      confidenceMap.set(containerNo, confidence);
    });
    
    setContainerConfidences(confidenceMap);
  }, [dimensionResults]); // containerNosを依存配列から削除して無限ループを防止

  // 特定の容器・測定箇所の結果を取得
  const getResult = (containerNo: string, locationId: string): DimensionResult | null => {
    return dimensionResults.find(
      r => r.container_no === containerNo && r.measurement_location_id === locationId
    ) || null;
  };

  // 容器の総合判定
  const getContainerJudgment = (containerNo: string): 'pass' | 'fail' | 'partial' => {
    const results = dimensionResults.filter(r => r.container_no === containerNo);
    
    if (results.length === 0) return 'partial';
    
    const hasFailure = results.some(r => r.is_within_tolerance === false);
    const allPass = results.every(r => r.is_within_tolerance === true);
    
    if (hasFailure) return 'fail';
    if (allPass) return 'pass';
    return 'partial';
  };

  // セルの背景色
  const getCellBackground = (isWithinTolerance: boolean | null): string => {
    if (isWithinTolerance === true) {
      return 'bg-green-50 text-green-800';  // 合格
    } else if (isWithinTolerance === false) {
      return 'bg-red-50 text-red-800';  // 不合格
    }
    return '';  // データなし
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

  if (measurementLocations.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        測定箇所が設定されていません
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
              {measurementLocations.map((location) => (
                <th
                  key={location.id}
                  className="border border-gray-300 px-3 py-2 text-center font-medium"
                  style={{ minWidth: '100px' }}
                >
                  <div className="flex flex-col items-center gap-1">
                    <span className="font-bold text-blue-700">測定{location.code}</span>
                    <span className="text-xs text-gray-600 font-normal">{location.name}</span>
                    {location.range && (
                      <span className="text-xs text-gray-500 font-normal">
                        {(location.range as any).min}～{(location.range as any).max}mm
                      </span>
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

                  {/* 各測定箇所の値 */}
                  {measurementLocations.map((location) => {
                    const result = getResult(containerNo, location.id);
                    const cellBg = result ? getCellBackground(result.is_within_tolerance) : '';

                    return (
                      <td
                        key={location.id}
                        className={`border border-gray-300 px-2 py-2 text-center ${cellBg}`}
                      >
                        {result ? (
                          <div className="flex items-center justify-center gap-1">
                            <Input
                              type="number"
                              step="0.01"
                              value={result.measured_value !== null ? result.measured_value : ''}
                              onChange={(e) => {
                                const value = e.target.value ? parseFloat(e.target.value) : null;
                                onValueChange(result.id, value);
                              }}
                              className={`h-8 w-20 text-center ${cellBg}`}
                              placeholder="-"
                            />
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
          <span>部分検査: {containerNos.filter(c => getContainerJudgment(c) === 'partial').length}</span>
        </div>
      </div>

      {/* 凡例 */}
      <div className="flex items-center gap-6 text-xs text-gray-600">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-50 border border-green-200"></div>
          <span>測定範囲内（合格）</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-50 border border-red-200"></div>
          <span>測定範囲外（不合格）</span>
        </div>
        <div className="flex items-center gap-2">
          <Edit2 className="h-3 w-3 text-blue-600" />
          <span>手動修正済み</span>
        </div>
      </div>
    </div>
  );
}
