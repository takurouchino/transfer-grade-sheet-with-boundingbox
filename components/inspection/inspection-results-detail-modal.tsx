"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { 
  X, 
  CheckCircle,
  XCircle,
  Eye
} from 'lucide-react';

interface InspectionResultsDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  appearanceResults: Array<{
    container_no: string;
    inspection_item_id: string;
    result: string;
    is_pass: boolean | null;
  }>;
  appearanceItems: Array<{
    id: string;
    code: string;
    name: string;
  }>;
  record: any;
}

export function InspectionResultsDetailModal({ 
  isOpen, 
  onClose, 
  appearanceResults,
  appearanceItems,
  record
}: InspectionResultsDetailModalProps) {
  
  // 容器番号のユニークリストを取得
  const containerNos = Array.from(
    new Set(appearanceResults.map(r => r.container_no))
  ).sort();

  // 特定の容器・検査項目の結果を取得
  const getAppearanceResult = (containerNo: string, itemId: string) => {
    return appearanceResults.find(
      r => r.container_no === containerNo && r.inspection_item_id === itemId
    );
  };

  // 統計情報の計算
  const calculateStats = () => {
    const totalChecks = containerNos.length * appearanceItems.length;
    const passCount = appearanceResults.filter(r => r.is_pass === true).length;
    const failCount = appearanceResults.filter(r => r.is_pass === false).length;
    
    return {
      totalContainers: containerNos.length,
      totalChecks,
      passCount,
      failCount,
      passRate: totalChecks > 0 ? (passCount / totalChecks) * 100 : 0,
    };
  };
  
  const stats = calculateStats();
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-hidden" style={{ width: '1200px', maxWidth: '95vw' }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            検査結果詳細（全容器分）
          </DialogTitle>
          <DialogDescription>
            非破壊検査・外観検査・色調検査の全容器データ
          </DialogDescription>
        </DialogHeader>
        
        {/* 統計情報 */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">容器数</div>
              <div className="text-lg font-bold text-gray-700">{stats.totalContainers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">検査項目数</div>
              <div className="text-lg font-bold text-gray-700">{appearanceItems.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">合格</div>
              <div className="text-lg font-bold text-green-600">{stats.passCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">不合格</div>
              <div className="text-lg font-bold text-red-600">{stats.failCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">合格率</div>
              <div className="text-lg font-bold text-blue-600">{stats.passRate.toFixed(1)}%</div>
            </CardContent>
          </Card>
        </div>

        {/* 総合結果サマリー */}
        <div className="grid grid-cols-3 gap-4 mb-4 p-4 bg-gray-50 rounded border">
          <div>
            <div className="text-xs text-gray-600 mb-1">非破壊検査結果</div>
            <Badge className={`${
              record.ndt_result === '合格' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
            }`}>
              {record.ndt_result || '未設定'}
            </Badge>
          </div>
          <div>
            <div className="text-xs text-gray-600 mb-1">外観検査結果</div>
            <Badge className={`${
              record.appearance_result === '合格' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
            }`}>
              {record.appearance_result || '未設定'}
            </Badge>
          </div>
          <div>
            <div className="text-xs text-gray-600 mb-1">色調検査結果</div>
            <Badge className={`${
              record.color_tone_result === '合格' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
            }`}>
              {record.color_tone_result || '未設定'}
            </Badge>
          </div>
        </div>
        
        {/* 外観検査結果テーブル */}
        <div className="flex-1 overflow-y-auto border rounded">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="border border-gray-300 px-2 py-2 text-left font-medium min-w-[100px]">
                  容器No.
                </th>
                {appearanceItems.map((item) => (
                  <th 
                    key={item.id} 
                    className="border border-gray-300 px-2 py-2 text-center font-medium min-w-[100px]"
                  >
                    {item.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {containerNos.length > 0 ? (
                containerNos.map((containerNo) => (
                  <tr key={containerNo} className="hover:bg-gray-50">
                    <td className="border border-gray-300 px-2 py-2 font-medium text-gray-700">
                      {containerNo}
                    </td>
                    {appearanceItems.map((item) => {
                      const result = getAppearanceResult(containerNo, item.id);
                      const isPass = result?.is_pass;
                      const resultText = result?.result || '-';
                      
                      return (
                        <td 
                          key={item.id} 
                          className={`border border-gray-300 px-2 py-2 text-center ${
                            isPass === true ? 'bg-green-50' : 
                            isPass === false ? 'bg-red-50' : ''
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1">
                            {isPass === true && <CheckCircle className="h-3 w-3 text-green-600" />}
                            {isPass === false && <XCircle className="h-3 w-3 text-red-600" />}
                            <span className={`${
                              isPass === true ? 'text-green-700 font-medium' :
                              isPass === false ? 'text-red-700 font-medium' :
                              'text-gray-500'
                            }`}>
                              {resultText}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={appearanceItems.length + 1} className="border border-gray-300 px-4 py-8 text-center text-gray-500">
                    外観検査データがありません
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* フッター */}
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button onClick={onClose} variant="outline">
            <X className="h-4 w-4 mr-1" />
            閉じる
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
