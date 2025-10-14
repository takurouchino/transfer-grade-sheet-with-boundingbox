"use client";

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { CheckCircle, XCircle, Edit2, MessageSquare } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface BasicInfoSectionProps {
  recordId: string;
  ocrData?: any;
  refreshKey?: number;
}

interface BasicInfoItem {
  category: string;
  name: string;
  source: string;
  action: 'compare' | 'transcribe' | 'judge';
  referenceValue?: string;
  ocrValue?: string;
  confidence?: number;
  fieldName: string;
}

export function BasicInfoSection({ recordId, ocrData, refreshKey }: BasicInfoSectionProps) {
  const [record, setRecord] = useState<any>(null);
  const [masterData, setMasterData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<BasicInfoItem[]>([]);

  // データ取得
  useEffect(() => {
    fetchData();
  }, [recordId, refreshKey]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // 検査記録取得
      const { supabase } = await import('@/lib/supabase/client');
      const { data: recordData } = await supabase
        .from('acceptance_inspection_records')
        .select('*')
        .eq('id', recordId)
        .single();

      setRecord(recordData);

      // マスタデータ取得（グレードが分かる場合）
      if ((recordData as any)?.product_grade || ocrData?.product_grade) {
        const grade = (recordData as any)?.product_grade || ocrData?.product_grade;
        const { data: master } = await supabase
          .from('acceptance_standards')
          .select('*')
          .eq('product_grade', grade)
          .single();

        setMasterData(master);
      }

      // 表示項目を構築
      buildDisplayItems(recordData, masterData, ocrData);

    } catch (error) {
      console.error('データ取得エラー:', error);
      toast.error('データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  // 表示項目を構築
  const buildDisplayItems = (recordData: any, masterData: any, ocrData: any) => {
    const newItems: BasicInfoItem[] = [
      {
        category: '受入情報',
        name: 'グレード',
        source: '検査成績表',
        action: 'compare',
        referenceValue: masterData?.product_grade,
        ocrValue: ocrData?.product_grade || recordData?.product_grade,
        confidence: ocrData?.confidence?.product_grade || 0.95,
        fieldName: 'product_grade'
      },
      {
        category: '受入情報',
        name: '容器番号（開始）',
        source: '検査成績表',
        action: 'transcribe',
        referenceValue: '-',
        ocrValue: ocrData?.container_no_start || recordData?.container_no_start,
        confidence: ocrData?.confidence?.container_no || 0.92,
        fieldName: 'container_no_start'
      },
      {
        category: '受入情報',
        name: '容器番号（終了）',
        source: '検査成績表',
        action: 'transcribe',
        referenceValue: '-',
        ocrValue: ocrData?.container_no_end || recordData?.container_no_end,
        confidence: ocrData?.confidence?.container_no || 0.92,
        fieldName: 'container_no_end'
      },
      {
        category: '受入情報',
        name: '数量',
        source: '検査成績表',
        action: 'transcribe',
        referenceValue: '-',
        ocrValue: ocrData?.quantity || recordData?.quantity,
        confidence: ocrData?.confidence?.quantity || 0.90,
        fieldName: 'quantity'
      },
      {
        category: '図面情報',
        name: '寸法図面番号',
        source: '検査成績表',
        action: 'compare',
        referenceValue: masterData?.standard_dimension_drawing,
        ocrValue: ocrData?.dimension_drawing || recordData?.dimension_drawing,
        confidence: ocrData?.confidence?.dimension_drawing || 0.88,
        fieldName: 'dimension_drawing'
      },
      {
        category: '図面情報',
        name: '組立部品図面番号',
        source: '検査成績表',
        action: 'compare',
        referenceValue: masterData?.standard_assembly_drawing,
        ocrValue: ocrData?.assembly_drawing || recordData?.assembly_drawing,
        confidence: ocrData?.confidence?.assembly_drawing || 0.89,
        fieldName: 'assembly_drawing'
      },
      {
        category: '検査結果',
        name: '非破壊検査',
        source: '検査成績表',
        action: 'judge',
        referenceValue: '合格',
        ocrValue: ocrData?.ndt_result || recordData?.ndt_result,
        confidence: ocrData?.confidence?.ndt_result || 0.97,
        fieldName: 'ndt_result'
      },
      {
        category: '検査結果',
        name: '外観検査',
        source: '検査成績表',
        action: 'judge',
        referenceValue: '合格',
        ocrValue: ocrData?.appearance_result || recordData?.appearance_result,
        confidence: ocrData?.confidence?.appearance_result || 0.96,
        fieldName: 'appearance_result'
      },
      {
        category: '検査結果',
        name: '色調検査',
        source: '検査成績表',
        action: 'judge',
        referenceValue: '合格',
        ocrValue: ocrData?.color_tone_result || recordData?.color_tone_result,
        confidence: ocrData?.confidence?.color_tone_result || 0.94,
        fieldName: 'color_tone_result'
      }
    ];

    setItems(newItems);
  };

  // 判定ロジック
  const getJudgment = (item: BasicInfoItem) => {
    if (item.action === 'transcribe') return null;
    if (!item.referenceValue || !item.ocrValue) return null;

    if (item.action === 'compare') {
      return item.referenceValue === item.ocrValue;
    }

    if (item.action === 'judge') {
      return item.ocrValue === '合格' || item.ocrValue === '○';
    }

    return null;
  };

  // セルの背景色
  const getCellBgColor = (item: BasicInfoItem) => {
    const judgment = getJudgment(item);
    
    if (judgment === null) return '';
    if (judgment === true) return item.action === 'judge' ? 'bg-green-100' : '';
    return 'bg-red-100';
  };

  // セルのテキスト色
  const getTextColor = (item: BasicInfoItem) => {
    const judgment = getJudgment(item);
    
    if (judgment === null) return '';
    if (judgment === true) return item.action === 'judge' ? 'text-green-800' : '';
    return 'text-red-600';
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">読み込み中...</p>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>基本情報検査記録表</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[12%]">カテゴリ</TableHead>
              <TableHead className="w-[18%]">項目名</TableHead>
              <TableHead className="w-[12%]">読取資料</TableHead>
              <TableHead className="w-[12%]">アクション区分</TableHead>
              <TableHead className="w-[16%]">リファレンス値</TableHead>
              <TableHead className="w-[16%]">OCR読取結果</TableHead>
              <TableHead className="w-[8%]">OCR読取精度</TableHead>
              <TableHead className="w-[6%]">FB</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, index) => {
              const judgment = getJudgment(item);
              const bgColor = getCellBgColor(item);
              const textColor = getTextColor(item);

              return (
                <TableRow key={index}>
                  <TableCell className="font-medium">{item.category}</TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.source}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {item.action === 'compare' ? '照合' : 
                       item.action === 'transcribe' ? '転記' : '判定'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{item.referenceValue || '-'}</TableCell>
                  <TableCell className={`text-sm ${bgColor} ${textColor}`}>
                    {item.ocrValue || '-'}
                    {judgment === false && (
                      <XCircle className="inline-block h-4 w-4 ml-1 text-red-600" />
                    )}
                    {judgment === true && item.action === 'judge' && (
                      <CheckCircle className="inline-block h-4 w-4 ml-1 text-green-600" />
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    {item.confidence ? `${(item.confidence * 100).toFixed(0)}%` : '-'}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm">
                      <MessageSquare className="h-4 w-4" />
                    </Button>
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
