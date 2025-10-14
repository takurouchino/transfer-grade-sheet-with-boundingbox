"use client";

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OCROperationPanel } from './ocr-operation-panel';
import { BasicInfoSection } from './basic-info-section';
import { DimensionResultsSection } from './dimension-results-section';
import { AppearanceResultsSection } from './appearance-results-section';
import { toast } from 'sonner';

interface InspectionRecordViewerV2Props {
  recordId: string;
}

export function InspectionRecordViewerV2({ recordId }: InspectionRecordViewerV2Props) {
  const [ocrData, setOcrData] = useState<any>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // OCR処理完了時のコールバック
  const handleOCRComplete = (result: any) => {
    setOcrData(result);
    setRefreshKey(prev => prev + 1); // データ再読み込み
    toast.success('OCR処理が完了しました。データを確認してください。');
  };

  return (
    <div className="flex flex-col h-screen">
      {/* 上部: OCR操作エリア（フレキシブル） */}
      <div className="flex-shrink-0 border-b bg-gray-50">
        <OCROperationPanel 
          recordId={recordId} 
          onOCRComplete={handleOCRComplete}
        />
      </div>

      {/* 下部: データ表示エリア（残りの高さ） */}
      <div className="flex-1 overflow-auto">
        <Tabs defaultValue="basic" className="h-full">
          <div className="border-b bg-white sticky top-0 z-10">
            <TabsList className="w-full justify-start">
              <TabsTrigger value="basic">基本情報</TabsTrigger>
              <TabsTrigger value="dimensions">寸法測定結果</TabsTrigger>
              <TabsTrigger value="appearance">外観検査結果</TabsTrigger>
            </TabsList>
          </div>

          <div className="p-4">
            <TabsContent value="basic" className="mt-0">
              <BasicInfoSection 
                recordId={recordId} 
                ocrData={ocrData}
                refreshKey={refreshKey}
              />
            </TabsContent>

            <TabsContent value="dimensions" className="mt-0">
              <DimensionResultsSection 
                recordId={recordId}
                refreshKey={refreshKey}
              />
            </TabsContent>

            <TabsContent value="appearance" className="mt-0">
              <AppearanceResultsSection 
                recordId={recordId}
                refreshKey={refreshKey}
              />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
