"use client";

import { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { CheckCircle, XCircle, Edit2, Save } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface DimensionResultsSectionProps {
  recordId: string;
  refreshKey?: number;
}

interface DimensionResult {
  id: string;
  container_no: string;
  measurement_location_id: string;
  measured_value: number | null;
  is_within_tolerance: boolean | null;
  ocr_confidence: number | null;
  manually_corrected: boolean;
  measurement_location: {
    code: string;
    name: string;
    range: { min: number; max: number };
    tolerance: { plus: number; minus: number };
    display_order: number;
  };
}

export function DimensionResultsSection({ recordId, refreshKey }: DimensionResultsSectionProps) {
  const [results, setResults] = useState<DimensionResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingCell, setEditingCell] = useState<{ container: string; code: string } | null>(null);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    fetchResults();
  }, [recordId, refreshKey]);

  const fetchResults = async () => {
    try {
      setLoading(true);
      
      const response = await fetch(`/api/dimension-results?record_id=${recordId}`);
      if (!response.ok) throw new Error('データ取得失敗');

      const data = await response.json();
      setResults(data.results || []);

    } catch (error) {
      console.error('寸法測定結果取得エラー:', error);
      toast.error('寸法測定結果の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  // 動的な列定義
  const { columns, containers } = useMemo(() => {
    // 測定箇所を抽出（ユニークなコード）
    const locationMap = new Map<string, any>();
    results.forEach(r => {
      if (!locationMap.has(r.measurement_location.code)) {
        locationMap.set(r.measurement_location.code, r.measurement_location);
      }
    });

    const sortedLocations = Array.from(locationMap.values()).sort(
      (a, b) => a.display_order - b.display_order
    );

    // 容器一覧を抽出
    const containerSet = new Set(results.map(r => r.container_no));
    const sortedContainers = Array.from(containerSet).sort();

    return {
      columns: sortedLocations,
      containers: sortedContainers
    };
  }, [results]);

  // 特定のセルの値を取得
  const getCellValue = (container: string, code: string): DimensionResult | undefined => {
    return results.find(
      r => r.container_no === container && r.measurement_location.code === code
    );
  };

  // セルの編集開始
  const handleCellDoubleClick = (container: string, code: string) => {
    const cell = getCellValue(container, code);
    setEditingCell({ container, code });
    setEditValue(cell?.measured_value?.toString() || '');
  };

  // セルの編集保存
  const handleSaveEdit = async () => {
    if (!editingCell) return;

    try {
      const cell = getCellValue(editingCell.container, editingCell.code);
      if (!cell) return;

      const newValue = parseFloat(editValue);
      if (isNaN(newValue)) {
        toast.error('数値を入力してください');
        return;
      }

      const response = await fetch(`/api/dimension-results/${cell.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          measured_value: newValue
        })
      });

      if (!response.ok) throw new Error('更新失敗');

      toast.success('測定値を更新しました');
      setEditingCell(null);
      fetchResults(); // 再読み込み

    } catch (error) {
      console.error('更新エラー:', error);
      toast.error('測定値の更新に失敗しました');
    }
  };

  // 容器ごとの判定
  const getContainerJudgment = (container: string): boolean => {
    const containerResults = results.filter(r => r.container_no === container);
    return containerResults.every(r => r.is_within_tolerance !== false);
  };

  if (loading) {
    return <div className="p-8 text-center">読み込み中...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>寸法測定結果表</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-white z-10 min-w-[100px]">
                容器No
              </TableHead>
              {columns.map(col => (
                <TableHead key={col.code} className="min-w-[100px]">
                  <div className="text-center">
                    <div className="font-semibold">測定{col.code}</div>
                    <div className="text-xs text-muted-foreground">{col.name}</div>
                  </div>
                </TableHead>
              ))}
              <TableHead className="sticky right-0 bg-white z-10 min-w-[80px]">
                判定
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {containers.map(container => {
              const judgment = getContainerJudgment(container);

              return (
                <TableRow key={container}>
                  <TableCell className="sticky left-0 bg-white z-10 font-medium">
                    {container}
                  </TableCell>
                  {columns.map(col => {
                    const cell = getCellValue(container, col.code);
                    const isEditing = editingCell?.container === container && 
                                     editingCell?.code === col.code;

                    const bgColor = cell?.is_within_tolerance === true ? 'bg-green-100' :
                                   cell?.is_within_tolerance === false ? 'bg-red-100' : '';
                    const textColor = cell?.is_within_tolerance === true ? 'text-green-800' :
                                     cell?.is_within_tolerance === false ? 'text-red-600' : '';

                    return (
                      <TableCell 
                        key={col.code}
                        className={cn('text-center relative', bgColor, textColor)}
                        onDoubleClick={() => handleCellDoubleClick(container, col.code)}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              step="0.01"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="w-20 h-8"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEdit();
                                if (e.key === 'Escape') setEditingCell(null);
                              }}
                            />
                            <Button size="sm" onClick={handleSaveEdit}>
                              <Save className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <>
                            {cell?.measured_value?.toFixed(2) || '-'}
                            {cell?.manually_corrected && (
                              <Edit2 className="inline-block h-3 w-3 ml-1 text-blue-600" />
                            )}
                          </>
                        )}
                      </TableCell>
                    );
                  })}
                  <TableCell className="sticky right-0 bg-white z-10 text-center">
                    {judgment ? (
                      <CheckCircle className="h-6 w-6 mx-auto text-green-600" />
                    ) : (
                      <XCircle className="h-6 w-6 mx-auto text-red-600" />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {/* 使い方のヒント */}
        <p className="text-xs text-muted-foreground mt-4">
          ヒント: セルをダブルクリックで編集できます
        </p>
      </CardContent>
    </Card>
  );
}
