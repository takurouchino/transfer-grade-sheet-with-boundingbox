'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { BoundingBoxOverlay, BoundingBoxLegend } from './bounding-box-overlay';
import { FieldBoundingBox } from '@/lib/types/ocr';
import { Eye, Code, Box } from 'lucide-react';

interface OCRResultWithBoundingBoxProps {
  fileId: string;
  filename: string;
  imageUrl: string;
  structuredData: any;
  boundingBoxes?: FieldBoundingBox[];
  confidence?: number;
}

/**
 * バウンディングボックス付きOCR結果表示コンポーネント
 * フェーズ3で追加
 */
export function OCRResultWithBoundingBox({
  fileId,
  filename,
  imageUrl,
  structuredData,
  boundingBoxes = [],
  confidence = 0
}: OCRResultWithBoundingBoxProps) {
  const [selectedField, setSelectedField] = useState<string>();

  // フィールド選択時の処理
  const handleFieldSelect = (fieldName: string) => {
    setSelectedField(fieldName);
    console.log('選択フィールド:', fieldName);
  };

  // 構造化データをフィールドリストに変換
  const dataFields = Object.entries(structuredData)
    .filter(([key]) => 
      !['confidence_score', 'extraction_timestamp', 'extracted_text', 'file_type'].includes(key)
    )
    .map(([key, value]) => ({
      name: key,
      value: value,
      hasBox: boundingBoxes.some(box => box.field_name === key)
    }));

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Box className="w-5 h-5 text-blue-600" />
              {filename}
            </CardTitle>
            <CardDescription>
              バウンディングボックス付きOCR結果
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={confidence > 0.7 ? 'default' : 'secondary'}>
              信頼度: {(confidence * 100).toFixed(0)}%
            </Badge>
            {boundingBoxes.length > 0 && (
              <Badge variant="outline" className="bg-blue-50">
                <Box className="w-3 h-3 mr-1" />
                {boundingBoxes.length}個のボックス
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <Tabs defaultValue="visual" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="visual" className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              ビジュアル表示
            </TabsTrigger>
            <TabsTrigger value="data" className="flex items-center gap-2">
              <Code className="w-4 h-4" />
              抽出データ
            </TabsTrigger>
            <TabsTrigger value="boxes" className="flex items-center gap-2">
              <Box className="w-4 h-4" />
              ボックス一覧
            </TabsTrigger>
          </TabsList>

          {/* ビジュアル表示タブ */}
          <TabsContent value="visual" className="space-y-4">
            {boundingBoxes.length > 0 ? (
              <>
                <BoundingBoxLegend />
                <div className="border rounded-lg overflow-hidden bg-gray-50 p-4">
                  <BoundingBoxOverlay
                    imageUrl={imageUrl}
                    boundingBoxes={boundingBoxes}
                    selectedField={selectedField}
                    onFieldSelect={handleFieldSelect}
                  />
                </div>
                {selectedField && (
                  <Alert>
                    <AlertDescription>
                      選択フィールド: <strong>{selectedField}</strong>
                      {' - '}
                      値: <strong>{structuredData[selectedField]}</strong>
                    </AlertDescription>
                  </Alert>
                )}
              </>
            ) : (
              <Alert>
                <AlertDescription>
                  このファイルにはバウンディングボックス情報がありません。
                  OCR処理を再実行してバウンディングボックスを取得できます。
                </AlertDescription>
              </Alert>
            )}
          </TabsContent>

          {/* 抽出データタブ */}
          <TabsContent value="data" className="space-y-4">
            <div className="grid gap-3">
              {dataFields.map(({ name, value, hasBox }) => (
                <div
                  key={name}
                  className={`
                    p-3 rounded-lg border transition-all cursor-pointer
                    ${selectedField === name 
                      ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-200' 
                      : 'bg-white hover:bg-gray-50'
                    }
                  `}
                  onClick={() => handleFieldSelect(name)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-gray-700">
                          {name}
                        </span>
                        {hasBox && (
                          <Badge variant="outline" className="text-xs">
                            <Box className="w-3 h-3 mr-1" />
                            位置情報あり
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm text-gray-900 font-mono">
                        {typeof value === 'object' 
                          ? JSON.stringify(value, null, 2)
                          : String(value)
                        }
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          {/* ボックス一覧タブ */}
          <TabsContent value="boxes" className="space-y-4">
            {boundingBoxes.length > 0 ? (
              <div className="grid gap-3">
                {boundingBoxes.map((box, index) => (
                  <div
                    key={`${box.field_name}-${index}`}
                    className={`
                      p-3 rounded-lg border transition-all cursor-pointer
                      ${selectedField === box.field_name 
                        ? 'bg-blue-50 border-blue-300' 
                        : 'bg-white hover:bg-gray-50'
                      }
                    `}
                    onClick={() => handleFieldSelect(box.field_name)}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <span className="text-sm font-medium text-gray-700">
                        {box.field_name}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        #{index + 1}
                      </Badge>
                    </div>
                    <div className="text-sm text-gray-900 mb-2">
                      値: <span className="font-mono">{String(box.field_value)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                      <div>位置: ({box.bounding_box.x.toFixed(3)}, {box.bounding_box.y.toFixed(3)})</div>
                      <div>サイズ: {box.bounding_box.width.toFixed(3)} × {box.bounding_box.height.toFixed(3)}</div>
                    </div>
                    {box.bounding_box.confidence && (
                      <div className="mt-2">
                        <Badge variant="secondary" className="text-xs">
                          信頼度: {(box.bounding_box.confidence * 100).toFixed(0)}%
                        </Badge>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <Alert>
                <AlertDescription>
                  バウンディングボックス情報がありません。
                </AlertDescription>
              </Alert>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}


