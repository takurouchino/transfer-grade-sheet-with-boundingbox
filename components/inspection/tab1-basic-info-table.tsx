"use client";

import React, { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MessageSquare, Eye } from 'lucide-react';

interface FieldRow {
  category: string;
  display_name: string;
  source_document: string;
  data_type: string;
  action_type: string;
  reference_value: string | null;
  ocr_value: string | null;
  judgment_value: string | null;
  ocr_confidence: number | null;
  field_key: string;
  is_dynamic: boolean;
  value_name?: string;  // オプション：値の説明
  is_inspection_result?: boolean;  // 検査結果行かどうか
}

interface Tab1BasicInfoTableProps {
  record: any;
  masterData: any;
  partItems: any[];  // 動的部品情報
  partItemResults?: any[];  // OCR抽出結果
  onFieldChange: (fieldKey: string, value: any) => void;
  onFeedbackClick: (fieldKey: string) => void;
  onNavigateToInspectionResults?: () => void;  // 検査結果タブに移動
}

export function Tab1BasicInfoTable({
  record,
  masterData,
  partItems,
  partItemResults = [],
  onFieldChange,
  onFeedbackClick,
  onNavigateToInspectionResults
}: Tab1BasicInfoTableProps) {

  const [rows, setRows] = useState<FieldRow[]>([]);

  useEffect(() => {
    buildRows();
  }, [record, masterData, partItems, partItemResults]);

  const buildRows = () => {
    const newRows: FieldRow[] = [];

    // 項目分類設定を取得（マスタに保存されている設定）
    const fieldClassification = masterData?.field_classification || {};
    
    // 項目分類から表示用のaction_typeを取得する関数
    const getActionType = (fieldKey: string): string => {
      const classification = fieldClassification[fieldKey];
      if (classification === 'comparison') return '照合';
      if (classification === 'transfer') return '転記';
      if (classification === 'manual') return '手動入力';
      // デフォルト値（field_classificationが設定されていない場合）
      if (fieldKey === 'product_grade' || fieldKey === 'dimension_drawing' || fieldKey === 'assembly_drawing') return '照合';
      if (fieldKey === 'container_no_start' || fieldKey === 'container_no_end' || fieldKey === 'quantity') return '転記';
      return '転記';
    };

    // 基本情報カテゴリ（固定）
    const gradeRef = masterData?.product_grade || null;
    const gradeOcr = record.product_grade;
    const gradeMatch = gradeRef && gradeOcr && gradeRef === gradeOcr;
    const gradeActionType = getActionType('product_grade');
    
    newRows.push({
      category: '基本情報',
      display_name: 'グレード',
      source_document: '検査成績表',
      data_type: 'TEXT',
      action_type: gradeActionType,
      reference_value: gradeRef,
      ocr_value: gradeOcr,
      judgment_value: gradeActionType === '照合' ? (gradeMatch ? '✓' : (gradeRef && gradeOcr ? '✗' : null)) : null,
      ocr_confidence: null,
      field_key: 'product_grade',
      is_dynamic: false
    });

    const dimDrawRef = masterData?.standard_dimension_drawing || null;
    const dimDrawOcr = record.dimension_drawing;
    const dimDrawMatch = dimDrawRef && dimDrawOcr && dimDrawRef === dimDrawOcr;
    const dimDrawActionType = getActionType('dimension_drawing');
    
    newRows.push({
      category: '基本情報',
      display_name: '寸法測定箇所指定図',
      source_document: '検査成績表',
      data_type: 'TEXT',
      action_type: dimDrawActionType,
      reference_value: dimDrawRef,
      ocr_value: dimDrawOcr,
      judgment_value: dimDrawActionType === '照合' ? (dimDrawMatch ? '✓' : (dimDrawRef && dimDrawOcr ? '✗' : null)) : null,
      ocr_confidence: null,
      field_key: 'dimension_drawing',
      is_dynamic: false
    });

    const asmDrawRef = masterData?.standard_assembly_drawing || null;
    const asmDrawOcr = record.assembly_drawing;
    const asmDrawMatch = asmDrawRef && asmDrawOcr && asmDrawRef === asmDrawOcr;
    const asmDrawActionType = getActionType('assembly_drawing');
    
    newRows.push({
      category: '基本情報',
      display_name: '組立・部品図番号',
      source_document: '検査成績表',
      data_type: 'TEXT',
      action_type: asmDrawActionType,
      reference_value: asmDrawRef,
      ocr_value: asmDrawOcr,
      judgment_value: asmDrawActionType === '照合' ? (asmDrawMatch ? '✓' : (asmDrawRef && asmDrawOcr ? '✗' : null)) : null,
      ocr_confidence: null,
      field_key: 'assembly_drawing',
      is_dynamic: false
    });

    newRows.push({
      category: '基本情報',
      display_name: '容器シリアルNo最小',
      source_document: '検査成績表',
      data_type: 'TEXT',
      action_type: getActionType('container_no_start'),
      reference_value: null,
      ocr_value: record.container_no_start,
      judgment_value: null,  // 転記項目なので判定なし
      ocr_confidence: null,
      field_key: 'container_no_start',
      is_dynamic: false
    });

    newRows.push({
      category: '基本情報',
      display_name: '容器シリアルNo最大',
      source_document: '検査成績表',
      data_type: 'TEXT',
      action_type: getActionType('container_no_end'),
      reference_value: null,
      ocr_value: record.container_no_end,
      judgment_value: null,  // 転記項目なので判定なし
      ocr_confidence: null,
      field_key: 'container_no_end',
      is_dynamic: false
    });

    newRows.push({
      category: '基本情報',
      display_name: '容器の本数',
      source_document: '検査成績表',
      data_type: 'NUMBER',
      action_type: getActionType('quantity'),
      reference_value: null,
      ocr_value: record.quantity?.toString() || null,
      judgment_value: null,  // 転記項目なので判定なし
      ocr_confidence: null,
      field_key: 'quantity',
      is_dynamic: false
    });

    newRows.push({
      category: '基本情報',
      display_name: '非破壊検査結果',
      source_document: '検査成績表',
      data_type: 'TEXT',
      action_type: '判定',
      reference_value: '合格',
      ocr_value: record.ndt_result,
      judgment_value: null,
      ocr_confidence: null,
      field_key: 'ndt_result',
      is_dynamic: false,
      is_inspection_result: true
    });

    newRows.push({
      category: '基本情報',
      display_name: '外観検査結果',
      source_document: '検査成績表',
      data_type: 'TEXT',
      value_name: '合格/不合格',
      action_type: '判定',
      reference_value: '合格',
      ocr_value: record.appearance_result,
      judgment_value: null,
      ocr_confidence: null,
      field_key: 'appearance_result',
      is_dynamic: false,
      is_inspection_result: true
    });

    newRows.push({
      category: '基本情報',
      display_name: '色調検査結果',
      source_document: '検査成績表',
      data_type: 'TEXT',
      action_type: '判定',
      reference_value: '合格',
      ocr_value: record.color_tone_result,
      judgment_value: null,
      ocr_confidence: null,
      field_key: 'color_tone_result',
      is_dynamic: false,
      is_inspection_result: true
    });

    // 部品情報カテゴリ（動的）
    partItems.forEach(item => {
      const itemRef = item.reference_value;
      
      // part_item_resultsからOCR値を取得
      const partItemResult = partItemResults.find((r) => r.part_item_id === item.id);
      const itemOcr = partItemResult?.ocr_value || null;
      const itemMatch = itemRef && itemOcr && itemRef === itemOcr;
      
      // データベースに保存されているaction_typeを使用（comparison → 照合、transfer → 転記）
      const actionType = item.action_type === 'comparison' ? '照合' : 
                         item.action_type === 'transfer' ? '転記' : 
                         item.action_type === 'manual' ? '手動入力' : '転記';
      
      // デバッグログ
      console.log('🔧 部品情報項目:', {
        display_name: item.display_name,
        reference_value: item.reference_value,
        db_action_type: item.action_type,
        display_action_type: actionType,
        field_key: item.field_key
      });
      
      // 照合項目の場合のみ判定値を計算
      let judgmentValue = null;
      if (actionType === '照合') {
        if (itemRef && itemOcr) {
          judgmentValue = itemMatch ? '✓' : '✗';
        }
      }
      
      newRows.push({
        category: '部品情報',  // カテゴリ: 部品情報（固定）
        display_name: item.display_name,  // 項目名: 部品名、部品番号、部品材質
        source_document: item.source_document || 'ミルシート',
        data_type: item.data_type || 'TEXT',
        action_type: actionType,
        reference_value: item.reference_value,  // 値: シェル、063-19234、A5052TD-H32等
        ocr_value: itemOcr,
        judgment_value: judgmentValue,
        ocr_confidence: null,
        field_key: `part_item_${item.id}`,
        is_dynamic: true
      });
    });

    // 管理情報カテゴリ（自動設定）
    newRows.push({
      category: '管理情報',
      display_name: '作成者',
      source_document: '自動',
      data_type: 'UUID',
      value_name: 'ユーザーID',
      action_type: '自動設定',
      reference_value: null,
      ocr_value: record.created_by || 'なし',
      judgment_value: null,
      ocr_confidence: null,
      field_key: 'created_by',
      is_dynamic: false
    });

    newRows.push({
      category: '管理情報',
      display_name: '更新者',
      source_document: '自動',
      data_type: 'UUID',
      value_name: 'ユーザーID',
      action_type: '自動設定',
      reference_value: null,
      ocr_value: record.updated_by || 'なし',
      judgment_value: null,
      ocr_confidence: null,
      field_key: 'updated_by',
      is_dynamic: false
    });

    newRows.push({
      category: '管理情報',
      display_name: '作成日時',
      source_document: '自動',
      data_type: 'TIMESTAMPTZ',
      value_name: 'タイムスタンプ',
      action_type: '自動設定',
      reference_value: null,
      ocr_value: record.created_at,
      judgment_value: null,
      ocr_confidence: null,
      field_key: 'created_at',
      is_dynamic: false
    });

    newRows.push({
      category: '管理情報',
      display_name: '更新日時',
      source_document: '自動',
      data_type: 'TIMESTAMPTZ',
      value_name: 'タイムスタンプ',
      action_type: '自動設定',
      reference_value: null,
      ocr_value: record.updated_at,
      judgment_value: null,
      ocr_confidence: null,
      field_key: 'updated_at',
      is_dynamic: false
    });

    setRows(newRows);
  };

  // 照合結果の判定
  const getComparisonStatus = (
    actionType: string,
    referenceValue: string | null,
    ocrValue: string | null
  ): 'match' | 'mismatch' | 'na' => {
    if (actionType !== '照合') return 'na';
    if (!referenceValue || !ocrValue) return 'na';
    
    const normalizedRef = String(referenceValue).toLowerCase().replace(/[-\s]/g, '');
    const normalizedOcr = String(ocrValue).toLowerCase().replace(/[-\s]/g, '');
    
    return normalizedRef === normalizedOcr ? 'match' : 'mismatch';
  };

  // セルの背景色を取得
  const getCellBackground = (row: FieldRow): string => {
    const comparisonStatus = getComparisonStatus(row.action_type, row.reference_value, row.ocr_value);

    if (row.action_type === '照合') {
      if (comparisonStatus === 'mismatch') {
        return 'bg-red-50 text-red-800';
      }
      return '';
    }

    return '';
  };

  return (
    <div className="space-y-4">
      {/* セクションヘッダー */}
      <div className="flex items-center gap-2">
        <h3 className="text-lg font-semibold">基本情報</h3>
        <Badge variant="outline">{rows.length}項目</Badge>
      </div>

      {/* テーブル */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-gray-300 text-sm">
          {/* ヘッダー */}
          <thead className="bg-gray-100">
            <tr>
              <th className="border border-gray-300 px-2 py-1.5 text-left font-medium text-xs" style={{ width: '12%' }}>カテゴリ</th>
              <th className="border border-gray-300 px-2 py-1.5 text-left font-medium text-xs" style={{ width: '15%' }}>項目名</th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-medium text-xs" style={{ width: '10%' }}>読取資料</th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-medium text-xs" style={{ width: '8%' }}>データ型</th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-medium text-xs" style={{ width: '10%' }}>アクション区分</th>
              <th className="border border-gray-300 px-2 py-1.5 text-left font-medium text-xs" style={{ width: '15%' }}>参照値</th>
              <th className="border border-gray-300 px-2 py-1.5 text-left font-medium text-xs" style={{ width: '15%' }}>OCR読取結果</th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-medium text-xs" style={{ width: '7%' }}>判定値</th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-medium text-xs" style={{ width: '6%' }}>OCR信頼性</th>
              <th className="border border-gray-300 px-2 py-1.5 text-center font-medium text-xs" style={{ width: '7%' }}>FB</th>
            </tr>
          </thead>

          {/* ボディ */}
          <tbody>
            {rows.map((row, index) => {
              const cellBg = getCellBackground(row);
              const comparisonStatus = getComparisonStatus(row.action_type, row.reference_value, row.ocr_value);

              return (
                <tr key={index} className="hover:bg-gray-50">
                  <td className="border border-gray-300 px-2 py-1 text-[11px] font-medium text-gray-700">{row.category}</td>
                  <td className="border border-gray-300 px-2 py-1 text-[11px]">{row.display_name}</td>
                  <td className="border border-gray-300 px-2 py-1 text-[10px] text-center">{row.source_document}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    <Badge className="text-[10px] bg-gray-100 text-gray-700 py-0">{row.data_type}</Badge>
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    <Badge className={`text-[10px] py-0 ${
                      row.action_type === '照合' ? 'bg-blue-100 text-blue-800' :
                      row.action_type === '転記' ? 'bg-green-100 text-green-800' :
                      row.action_type === '判定' ? 'bg-purple-100 text-purple-800' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {row.action_type}
                    </Badge>
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-[11px]">{row.reference_value || '-'}</td>
                  <td className={`border border-gray-300 px-2 py-1 ${cellBg}`}>
                    {row.action_type === '自動設定' ? (
                      <span className="text-[10px] text-gray-500">{row.ocr_value || '-'}</span>
                    ) : row.action_type === '判定' ? (
                      <select
                        value={row.ocr_value || ''}
                        onChange={(e) => onFieldChange(row.field_key, e.target.value)}
                        className={`h-6 text-[11px] border border-gray-300 rounded px-1 w-full ${cellBg}`}
                      >
                        <option value="">-</option>
                        <option value="合格">合格</option>
                        <option value="不合格">不合格</option>
                      </select>
                    ) : (
                      <Input
                        type="text"
                        value={row.ocr_value !== null && row.ocr_value !== undefined ? row.ocr_value : ''}
                        onChange={(e) => onFieldChange(row.field_key, e.target.value)}
                        className={`h-6 text-[11px] ${cellBg}`}
                        placeholder="-"
                      />
                    )}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    {row.judgment_value && (
                      <span className={`font-bold text-sm ${
                        row.judgment_value === '✓' ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {row.judgment_value}
                      </span>
                    )}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-center text-[10px] text-gray-400">-</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {row.is_inspection_result && onNavigateToInspectionResults && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={onNavigateToInspectionResults}
                          className="h-6 px-2"
                          title="検査結果タブで全容器の詳細を確認"
                        >
                          <Eye className="h-3 w-3 mr-1" />
                          <span className="text-[10px]">詳細</span>
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onFeedbackClick(row.field_key)}
                        className="h-6 w-6 p-0"
                      >
                        <MessageSquare className="h-3 w-3 text-gray-400" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
