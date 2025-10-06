"use client";

import React from 'react';
import { Badge } from '@/components/ui/badge';

interface Tab2DimensionMeasurementInfoTableProps {
  measurementLocations: any[];
  masterData: any;
}

export function Tab2DimensionMeasurementInfoTable({
  measurementLocations,
  masterData
}: Tab2DimensionMeasurementInfoTableProps) {

  // 各測定箇所について3行を生成（参照情報のみ）
  const rows: any[] = [];

  measurementLocations.forEach((location) => {
    // 行1: 測定箇所名
    rows.push({
      category: '寸法測定',
      item_name: '測定箇所',  // 固定値
      master_value: location.name,  // 「測定箇所A」
      measurement_code: location.code
    });

    // 行2: 測定方法
    rows.push({
      category: '寸法測定',
      item_name: '  └ 測定方法',  // 固定値
      master_value: location.method || '-',
      measurement_code: location.code
    });

    // 行3: 測定範囲
    const rangeValue = location.range ? `${location.range.min}～${location.range.max}` : '-';
    rows.push({
      category: '寸法測定',
      item_name: '  └ 測定範囲',  // 固定値
      master_value: rangeValue,
      measurement_code: location.code
    });
  });

  return (
    <div className="space-y-4">
      {/* セクションヘッダー */}
      <div className="flex items-center gap-2">
        <h3 className="text-lg font-semibold">寸法測定情報（マスタ参照）</h3>
        <Badge variant="outline">{measurementLocations.length}箇所 × 3項目 = {rows.length}行</Badge>
      </div>

      {/* テーブル */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-gray-300 text-sm">
          {/* ヘッダー */}
          <thead className="bg-gray-100">
            <tr>
              <th className="border border-gray-300 px-3 py-2 text-left font-medium text-xs" style={{ width: '20%' }}>カテゴリ</th>
              <th className="border border-gray-300 px-3 py-2 text-left font-medium text-xs" style={{ width: '40%' }}>項目名</th>
              <th className="border border-gray-300 px-3 py-2 text-left font-medium text-xs" style={{ width: '40%' }}>マスタの値（参照）</th>
            </tr>
          </thead>

          {/* ボディ */}
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="hover:bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 text-[11px] font-medium text-gray-700">
                  {row.category}
                </td>
                <td className="border border-gray-300 px-3 py-2 text-[11px]">
                  {row.item_name}
                </td>
                <td className="border border-gray-300 px-3 py-2 text-[11px] font-medium text-blue-700">
                  {row.master_value || '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 説明 */}
      <div className="text-xs text-gray-600 bg-blue-50 p-3 rounded border border-blue-200">
        <p className="font-medium mb-1">📋 寸法測定マスタ情報</p>
        <p>各測定箇所（A～J）について、マスタに登録された測定方法と測定範囲を参照表示しています。</p>
        <p className="mt-1">実際の測定値の入力は「検査結果」タブで行います。</p>
      </div>
    </div>
  );
}
