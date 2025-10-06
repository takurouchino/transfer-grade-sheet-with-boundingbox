"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { X, CheckCircle, XCircle } from 'lucide-react';

interface InspectionResultsSimpleModalProps {
  isOpen: boolean;
  onClose: () => void;
  containers: Array<{
    container_no: string;
    ndt_result?: string;
    appearance_result?: string;
    color_tone_result?: string;
    appearance?: {
      [key: string]: string;
    };
  }>;
}

export function InspectionResultsSimpleModal({ 
  isOpen, 
  onClose, 
  containers
}: InspectionResultsSimpleModalProps) {
  
  // デバッグログ
  console.log('🔍 InspectionResultsSimpleModal - containers:', containers);
  console.log('containers length:', containers.length);
  if (containers.length > 0) {
    console.log('first container:', containers[0]);
    console.log('first container ndt_result:', containers[0].ndt_result);
    console.log('first container appearance_result:', containers[0].appearance_result);
    console.log('first container color_tone_result:', containers[0].color_tone_result);
  }

  // 統計情報の計算（容器ごとの3項目：非破壊・外観・色調）
  const calculateStats = () => {
    const totalChecks = containers.length * 3; // 各容器に3項目（非破壊、外観、色調）
    let passCount = 0;
    let failCount = 0;
    
    containers.forEach(container => {
      // 非破壊検査
      if (container.ndt_result === '無' || container.ndt_result === '合格' || container.ndt_result === '正常') {
        passCount++;
      } else if (container.ndt_result === '有' || container.ndt_result === '不合格' || container.ndt_result === '異常') {
        failCount++;
      }
      
      // 外観検査
      if (container.appearance_result === '無' || container.appearance_result === '合格' || container.appearance_result === '正常') {
        passCount++;
      } else if (container.appearance_result === '有' || container.appearance_result === '不合格' || container.appearance_result === '異常') {
        failCount++;
      }
      
      // 色調検査
      if (container.color_tone_result === '無' || container.color_tone_result === '合格' || container.color_tone_result === '正常') {
        passCount++;
      } else if (container.color_tone_result === '有' || container.color_tone_result === '不合格' || container.color_tone_result === '異常') {
        failCount++;
      }
    });
    
    return {
      totalContainers: containers.length,
      totalChecks,
      passCount,
      failCount,
      passRate: totalChecks > 0 ? (passCount / totalChecks) * 100 : 0,
    };
  };
  
  const stats = calculateStats();
  
  console.log('calculated stats:', stats);
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-hidden" style={{ width: '1000px', maxWidth: '95vw' }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            外観検査結果詳細（OCR抽出データ）
          </DialogTitle>
          <DialogDescription>
            全容器の外観検査データ
          </DialogDescription>
        </DialogHeader>
        
        {/* 統計情報 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">容器数</div>
              <div className="text-lg font-bold text-gray-700">{stats.totalContainers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">検査項目数</div>
              <div className="text-lg font-bold text-gray-700">3項目</div>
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
        </div>
        
        {/* 検査結果テーブル（容器ごとの3項目） */}
        <div className="flex-1 overflow-y-auto border rounded">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="border border-gray-300 px-3 py-2 text-left font-medium min-w-[100px]">
                  容器No.
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center font-medium min-w-[120px]">
                  非破壊検査
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center font-medium min-w-[120px]">
                  外観検査
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center font-medium min-w-[120px]">
                  色調検査
                </th>
              </tr>
            </thead>
            <tbody>
              {containers.length > 0 ? (
                containers.map((container) => {
                  // 非破壊検査の判定
                  const ndtResult = container.ndt_result || '-';
                  const ndtIsPass = ndtResult === '無' || ndtResult === '合格' || ndtResult === '正常' || ndtResult === '異常なし';
                  const ndtIsFail = ndtResult === '有' || ndtResult === '不合格' || ndtResult === '異常';
                  
                  // 外観検査の判定
                  const appResult = container.appearance_result || '-';
                  const appIsPass = appResult === '無' || appResult === '合格' || appResult === '正常' || appResult === '異常なし';
                  const appIsFail = appResult === '有' || appResult === '不合格' || appResult === '異常';
                  
                  // 色調検査の判定
                  const colorResult = container.color_tone_result || '-';
                  const colorIsPass = colorResult === '無' || colorResult === '合格' || colorResult === '正常' || colorResult === '異常なし';
                  const colorIsFail = colorResult === '有' || colorResult === '不合格' || colorResult === '異常';
                  
                  return (
                    <tr key={container.container_no} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-3 py-2 font-medium text-gray-700">
                        {container.container_no}
                      </td>
                      
                      {/* 非破壊検査 */}
                      <td className={`border border-gray-300 px-3 py-2 text-center ${
                        ndtIsPass ? 'bg-green-50' : ndtIsFail ? 'bg-red-50' : ''
                      }`}>
                        <div className="flex items-center justify-center gap-1">
                          {ndtIsPass && <CheckCircle className="h-4 w-4 text-green-600" />}
                          {ndtIsFail && <XCircle className="h-4 w-4 text-red-600" />}
                          <span className={`${
                            ndtIsPass ? 'text-green-700 font-medium' :
                            ndtIsFail ? 'text-red-700 font-medium' :
                            'text-gray-500'
                          }`}>
                            {ndtResult}
                          </span>
                        </div>
                      </td>
                      
                      {/* 外観検査 */}
                      <td className={`border border-gray-300 px-3 py-2 text-center ${
                        appIsPass ? 'bg-green-50' : appIsFail ? 'bg-red-50' : ''
                      }`}>
                        <div className="flex items-center justify-center gap-1">
                          {appIsPass && <CheckCircle className="h-4 w-4 text-green-600" />}
                          {appIsFail && <XCircle className="h-4 w-4 text-red-600" />}
                          <span className={`${
                            appIsPass ? 'text-green-700 font-medium' :
                            appIsFail ? 'text-red-700 font-medium' :
                            'text-gray-500'
                          }`}>
                            {appResult}
                          </span>
                        </div>
                      </td>
                      
                      {/* 色調検査 */}
                      <td className={`border border-gray-300 px-3 py-2 text-center ${
                        colorIsPass ? 'bg-green-50' : colorIsFail ? 'bg-red-50' : ''
                      }`}>
                        <div className="flex items-center justify-center gap-1">
                          {colorIsPass && <CheckCircle className="h-4 w-4 text-green-600" />}
                          {colorIsFail && <XCircle className="h-4 w-4 text-red-600" />}
                          <span className={`${
                            colorIsPass ? 'text-green-700 font-medium' :
                            colorIsFail ? 'text-red-700 font-medium' :
                            'text-gray-500'
                          }`}>
                            {colorResult}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="border border-gray-300 px-4 py-8 text-center text-gray-500">
                    容器データがありません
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
