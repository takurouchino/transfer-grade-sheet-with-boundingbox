"use client";

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, AlertTriangle } from 'lucide-react';

interface Tab3IntegratedResultsMatrixTableProps {
  measurementLocations: any[];
  dimensionResults: any[];
  record: any;
  containerInspectionResults?: any[];  // 容器ごとの検査結果
}

export function Tab3IntegratedResultsMatrixTable({
  measurementLocations,
  dimensionResults,
  record,
  containerInspectionResults = []
}: Tab3IntegratedResultsMatrixTableProps) {

  console.log('🎯 Tab3IntegratedResultsMatrixTable - 受信したprops:', {
    measurementLocationsCount: measurementLocations.length,
    dimensionResultsCount: dimensionResults.length,
    containerInspectionResultsCount: containerInspectionResults.length,
    record_id: record.id,
    dimensionResults: dimensionResults,
    containerInspectionResults: containerInspectionResults
  });

  // 容器番号のユニークリストを取得
  const containerNos = Array.from(
    new Set(dimensionResults.map(r => r.container_no))
  ).sort();

  console.log('📦 抽出した容器番号リスト:', containerNos);

  // 特定の容器・測定箇所の結果を取得
  const getDimensionValue = (containerNo: string, locationId: string): any => {
    const result = dimensionResults.find(
      r => r.container_no === containerNo && r.measurement_location_id === locationId
    );
    return result?.measured_value;
  };

  // 測定値が範囲内かチェック
  const isWithinTolerance = (containerNo: string, locationId: string): boolean | null => {
    const result = dimensionResults.find(
      r => r.container_no === containerNo && r.measurement_location_id === locationId
    );
    return result?.is_within_tolerance ?? null;
  };

  // 容器ごとの検査結果を取得
  const getContainerInspectionResult = (containerNo: string, resultType: 'ndt' | 'appearance' | 'color_tone'): string | null => {
    const result = containerInspectionResults.find(r => r.container_no === containerNo);
    if (!result) return null;
    
    switch (resultType) {
      case 'ndt':
        return result.ndt_result;
      case 'appearance':
        return result.appearance_result;
      case 'color_tone':
        return result.color_tone_result;
      default:
        return null;
    }
  };

  // セルの背景色
  const getCellBackground = (isWithin: boolean | null): string => {
    if (isWithin === true) return 'bg-green-50';
    if (isWithin === false) return 'bg-red-50';
    return 'bg-white';
  };

  // 容器の総合判定
  const getContainerJudgment = (containerNo: string): 'pass' | 'fail' => {
    const containerResults = dimensionResults.filter(r => r.container_no === containerNo);
    const hasFailure = containerResults.some(r => r.is_within_tolerance === false);
    
    // 非破壊検査・外観検査・色調検査も考慮（簡易版）
    const ndtFail = record.ndt_result?.includes('不合格');
    const appearanceFail = record.appearance_result?.includes('不合格');
    const colorFail = record.color_tone_result?.includes('不合格');
    
    if (hasFailure || ndtFail || appearanceFail || colorFail) {
      return 'fail';
    }
    
    return 'pass';
  };

  // 検査結果のテキストと色
  const getInspectionResultDisplay = (result: string | null): { text: string; color: string } => {
    if (!result) return { text: '-', color: 'text-gray-400' };
    
    if (result.includes('合格') || result === '○') {
      return { text: result, color: 'text-green-700' };
    } else if (result.includes('不合格') || result === '×') {
      return { text: result, color: 'text-red-700' };
    }
    
    return { text: result, color: 'text-gray-700' };
  };

  if (containerNos.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>OCR処理を実行すると検査結果が表示されます</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* セクションヘッダー */}
      <div className="flex items-center gap-2">
        <h3 className="text-lg font-semibold">検査結果統合マトリックス</h3>
        <Badge variant="outline">{containerNos.length}容器 × {measurementLocations.length + 4}列</Badge>
      </div>

      {/* テーブル（横スクロール対応） */}
      <div className="overflow-x-auto border border-gray-300 rounded">
        <table className="w-full border-collapse text-sm">
          {/* ヘッダー */}
          <thead className="bg-gray-100">
            <tr>
              {/* 容器番号 */}
              <th className="border border-gray-300 px-2 py-1.5 text-center font-bold text-xs sticky left-0 bg-gray-100 z-10" style={{ minWidth: '90px' }}>
                容器番号
              </th>

              {/* 寸法測定箇所（動的） */}
              {measurementLocations.map((location) => (
                <th key={location.id} className="border border-gray-300 px-2 py-1.5 text-center font-bold text-xs" style={{ minWidth: '70px' }}>
                  測定箇所{location.code}
                </th>
              ))}

              {/* 検査結果（固定） */}
              <th className="border border-gray-300 px-2 py-1.5 text-center font-bold text-xs" style={{ minWidth: '90px' }}>
                非破壊検査
              </th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-bold text-xs" style={{ minWidth: '90px' }}>
                外観検査
              </th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-bold text-xs" style={{ minWidth: '70px' }}>
                色調
              </th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-bold text-xs" style={{ minWidth: '70px' }}>
                総合判定
              </th>
            </tr>
          </thead>

          {/* ボディ */}
          <tbody>
            {containerNos.map((containerNo) => {
              const judgment = getContainerJudgment(containerNo);
              
              // 容器ごとの検査結果を取得（なければ全体の結果を使用）
              const ndtResult = getContainerInspectionResult(containerNo, 'ndt') || record.ndt_result;
              const appearanceResult = getContainerInspectionResult(containerNo, 'appearance') || record.appearance_result;
              const colorResult = getContainerInspectionResult(containerNo, 'color_tone') || record.color_tone_result;
              
              const ndtDisplay = getInspectionResultDisplay(ndtResult);
              const appearanceDisplay = getInspectionResultDisplay(appearanceResult);
              const colorDisplay = getInspectionResultDisplay(colorResult);

              return (
                <tr key={containerNo} className="hover:bg-gray-50">
                  {/* 容器番号 */}
                  <td className="border border-gray-300 px-2 py-1 text-center font-medium text-[11px] sticky left-0 bg-white z-10">
                    {containerNo}
                  </td>

                  {/* 各測定箇所の値 */}
                  {measurementLocations.map((location) => {
                    const value = getDimensionValue(containerNo, location.id);
                    const isWithin = isWithinTolerance(containerNo, location.id);
                    const cellBg = getCellBackground(isWithin);

                    return (
                      <td
                        key={location.id}
                        className={`border border-gray-300 px-2 py-1 text-center text-[11px] ${cellBg}`}
                      >
                        {value !== null && value !== undefined ? value : '-'}
                      </td>
                    );
                  })}

                  {/* 非破壊検査 */}
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    <span className={`${ndtDisplay.color} text-[11px]`}>{ndtDisplay.text}</span>
                  </td>

                  {/* 外観検査 */}
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    <span className={`${appearanceDisplay.color} text-[11px]`}>{appearanceDisplay.text}</span>
                  </td>

                  {/* 色調 */}
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    <span className={`${colorDisplay.color} text-[11px]`}>{colorDisplay.text}</span>
                  </td>

                  {/* 総合判定 */}
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    {judgment === 'pass' ? (
                      <CheckCircle className="h-5 w-5 text-green-600 mx-auto" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-600 mx-auto" />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* サマリー */}
      <div className="flex items-center gap-6 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="font-medium">総容器数:</span>
          <span>{containerNos.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle className="h-3.5 w-3.5 text-green-600" />
          <span>合格: {containerNos.filter(c => getContainerJudgment(c) === 'pass').length}</span>
        </div>
        <div className="flex items-center gap-2">
          <XCircle className="h-3.5 w-3.5 text-red-600" />
          <span>不合格: {containerNos.filter(c => getContainerJudgment(c) === 'fail').length}</span>
        </div>
      </div>

      {/* 凡例 */}
      <div className="flex items-center gap-6 text-[10px] text-gray-600">
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 bg-green-50 border border-green-200"></div>
          <span>測定範囲内</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 bg-red-50 border border-red-200"></div>
          <span>測定範囲外</span>
        </div>
      </div>
    </div>
  );
}
