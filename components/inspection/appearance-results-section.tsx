"use client";

import { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface AppearanceResultsSectionProps {
  recordId: string;
  refreshKey?: number;
}

interface AppearanceResult {
  id: string;
  container_no: string;
  inspection_item_id: string;
  result: string;
  is_pass: boolean | null;
  ocr_confidence: number | null;
  manually_corrected: boolean;
  inspection_item: {
    code: string;
    name: string;
    criteria: string;
    display_order: number;
  };
}

export function AppearanceResultsSection({ recordId, refreshKey }: AppearanceResultsSectionProps) {
  const [results, setResults] = useState<AppearanceResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchResults();
  }, [recordId, refreshKey]);

  const fetchResults = async () => {
    try {
      setLoading(true);
      
      const response = await fetch(`/api/appearance-results?record_id=${recordId}`);
      if (!response.ok) throw new Error('データ取得失敗');

      const data = await response.json();
      setResults(data.results || []);

    } catch (error) {
      console.error('外観検査結果取得エラー:', error);
      toast.error('外観検査結果の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  // 動的な列定義
  const { items, containers } = useMemo(() => {
    // 外観検査項目を抽出
    const itemMap = new Map<string, any>();
    results.forEach(r => {
      if (!itemMap.has(r.inspection_item.code)) {
        itemMap.set(r.inspection_item.code, r.inspection_item);
      }
    });

    const sortedItems = Array.from(itemMap.values()).sort(
      (a, b) => a.display_order - b.display_order
    );

    // 容器一覧を抽出
    const containerSet = new Set(results.map(r => r.container_no));
    const sortedContainers = Array.from(containerSet).sort();

    return {
      items: sortedItems,
      containers: sortedContainers
    };
  }, [results]);

  // 特定のセルの値を取得
  const getCellValue = (container: string, code: string): AppearanceResult | undefined => {
    return results.find(
      r => r.container_no === container && r.inspection_item.code === code
    );
  };

  // 検査結果を更新
  const handleResultChange = async (resultId: string, newResult: string) => {
    try {
      const response = await fetch(`/api/appearance-results/${resultId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ result: newResult })
      });

      if (!response.ok) throw new Error('更新失敗');

      toast.success('検査結果を更新しました');
      fetchResults(); // 再読み込み

    } catch (error) {
      console.error('更新エラー:', error);
      toast.error('検査結果の更新に失敗しました');
    }
  };

  // 容器ごとの判定
  const getContainerJudgment = (container: string): 'pass' | 'fail' | 'partial' => {
    const containerResults = results.filter(r => r.container_no === container);
    const allPass = containerResults.every(r => r.is_pass === true);
    const anyFail = containerResults.some(r => r.is_pass === false);
    const anyNull = containerResults.some(r => r.is_pass === null);

    if (allPass) return 'pass';
    if (anyFail) return 'fail';
    if (anyNull) return 'partial';
    return 'pass';
  };

  if (loading) {
    return <div className="p-8 text-center">読み込み中...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>外観検査結果表</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-white z-10 min-w-[100px]">
                容器No
              </TableHead>
              {items.map(item => (
                <TableHead key={item.code} className="min-w-[120px]">
                  <div className="text-center">
                    <div className="font-semibold">{item.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {item.criteria?.substring(0, 20)}...
                    </div>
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
                  {items.map(item => {
                    const cell = getCellValue(container, item.code);

                    const bgColor = cell?.is_pass === true ? 'bg-green-100' :
                                   cell?.is_pass === false ? 'bg-red-100' :
                                   'bg-gray-100';
                    const textColor = cell?.is_pass === true ? 'text-green-800' :
                                     cell?.is_pass === false ? 'text-red-600' :
                                     'text-gray-600';

                    return (
                      <TableCell key={item.code} className={cn('text-center', bgColor, textColor)}>
                        <Select
                          value={cell?.result || ''}
                          onValueChange={(value) => cell && handleResultChange(cell.id, value)}
                        >
                          <SelectTrigger className="w-full border-0 bg-transparent">
                            <SelectValue placeholder="-" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="合格">合格</SelectItem>
                            <SelectItem value="不合格">不合格</SelectItem>
                            <SelectItem value="未検査">未検査</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                    );
                  })}
                  <TableCell className="sticky right-0 bg-white z-10 text-center">
                    {judgment === 'pass' && (
                      <CheckCircle className="h-6 w-6 mx-auto text-green-600" />
                    )}
                    {judgment === 'fail' && (
                      <XCircle className="h-6 w-6 mx-auto text-red-600" />
                    )}
                    {judgment === 'partial' && (
                      <AlertTriangle className="h-6 w-6 mx-auto text-yellow-600" />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
