"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { Upload, Scan, FileText, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

interface OCROperationPanelProps {
  recordId?: string;
  onOCRComplete?: (result: any) => void;
}

interface OCRStatus {
  stage: 'idle' | 'uploading' | 'processing' | 'completed' | 'error';
  progress: number;
  message: string;
}

export function OCROperationPanel({ recordId, onOCRComplete }: OCROperationPanelProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<OCRStatus>({
    stage: 'idle',
    progress: 0,
    message: '画像またはPDFファイルをアップロードしてください'
  });
  const [ocrResult, setOcrResult] = useState<any>(null);

  // ファイル選択
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);
    handleFiles(selectedFiles);
  };

  // ドラッグ&ドロップ
  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const droppedFiles = Array.from(event.dataTransfer.files);
    handleFiles(droppedFiles);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  // ファイル処理
  const handleFiles = (selectedFiles: File[]) => {
    // ファイル形式チェック
    const validFiles = selectedFiles.filter(file => {
      const isValid = file.type === 'application/pdf' || 
                     file.type.startsWith('image/');
      if (!isValid) {
        toast.error(`${file.name}: 対応していないファイル形式です`);
      }
      return isValid;
    });

    // ファイルサイズチェック（50MB）
    const maxSize = 50 * 1024 * 1024;
    const sizeChecked = validFiles.filter(file => {
      if (file.size > maxSize) {
        toast.error(`${file.name}: ファイルサイズが50MBを超えています`);
        return false;
      }
      return true;
    });

    if (sizeChecked.length === 0) return;

    setFiles(sizeChecked);
    
    // プレビュー生成（最初のファイル）
    if (sizeChecked[0].type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreview(e.target?.result as string);
      };
      reader.readAsDataURL(sizeChecked[0]);
    } else {
      setPreview(null);
    }

    setOcrStatus({
      stage: 'idle',
      progress: 0,
      message: `${sizeChecked.length}個のファイルを選択しました`
    });
  };

  // OCR処理開始
  const handleOCRProcess = async () => {
    if (files.length === 0) {
      toast.error('ファイルを選択してください');
      return;
    }

    try {
      setOcrStatus({
        stage: 'uploading',
        progress: 10,
        message: 'ファイルをアップロード中...'
      });

      // ファイルアップロード
      const formData = new FormData();
      files.forEach(file => {
        formData.append('files', file);
      });

      const uploadResponse = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData
      });

      if (!uploadResponse.ok) {
        throw new Error('ファイルのアップロードに失敗しました');
      }

      const uploadData = await uploadResponse.json();
      const fileIds = uploadData.files.map((f: any) => f.id);

      setOcrStatus({
        stage: 'processing',
        progress: 40,
        message: 'OCR処理中...'
      });

      // OCR処理実行
      const ocrResponse = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_ids: fileIds,
          record_id: recordId
        })
      });

      if (!ocrResponse.ok) {
        throw new Error('OCR処理に失敗しました');
      }

      const ocrData = await ocrResponse.json();

      setOcrStatus({
        stage: 'completed',
        progress: 100,
        message: 'OCR処理が完了しました'
      });

      setOcrResult(ocrData);
      toast.success('OCR処理が完了しました');

      if (onOCRComplete) {
        onOCRComplete(ocrData);
      }

    } catch (error: any) {
      console.error('OCR処理エラー:', error);
      setOcrStatus({
        stage: 'error',
        progress: 0,
        message: error.message || 'OCR処理中にエラーが発生しました'
      });
      toast.error(error.message || 'OCR処理に失敗しました');
    }
  };

  return (
    <div className="h-full flex flex-col p-4 space-y-4">
      {/* ファイルアップロードエリア */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Upload className="h-5 w-5" />
            ファイルアップロード
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div
            className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary transition-colors cursor-pointer"
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => document.getElementById('file-input')?.click()}
          >
            <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-2">
              クリックまたはドラッグ&ドロップでファイルをアップロード
            </p>
            <p className="text-xs text-muted-foreground">
              対応形式: PDF, PNG, JPEG（最大50MB）
            </p>
            <input
              id="file-input"
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {/* 選択されたファイル一覧 */}
          {files.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium">選択されたファイル:</p>
              {files.map((file, index) => (
                <div key={index} className="flex items-center gap-2 text-sm p-2 bg-gray-50 rounded">
                  <FileText className="h-4 w-4" />
                  <span>{file.name}</span>
                  <span className="text-muted-foreground">
                    ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* プレビュー・処理状況エリア */}
      {(preview || ocrStatus.stage !== 'idle') && (
        <div className="flex-1 grid grid-cols-2 gap-4 min-h-0">
          {/* 画像プレビュー */}
          {preview && (
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle className="text-base">画像プレビュー</CardTitle>
              </CardHeader>
              <CardContent className="h-[300px] overflow-auto">
                <img 
                  src={preview} 
                  alt="Preview" 
                  className="w-full border rounded"
                />
              </CardContent>
            </Card>
          )}

          {/* OCR処理状況 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">OCR処理状況</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* ステータス表示 */}
              <div className="flex items-center gap-2">
                {ocrStatus.stage === 'processing' && (
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                )}
                {ocrStatus.stage === 'completed' && (
                  <CheckCircle className="h-5 w-5 text-green-600" />
                )}
                {ocrStatus.stage === 'error' && (
                  <AlertCircle className="h-5 w-5 text-red-600" />
                )}
                <span className="text-sm font-medium">{ocrStatus.message}</span>
              </div>

              {/* プログレスバー */}
              {ocrStatus.stage !== 'idle' && ocrStatus.stage !== 'error' && (
                <Progress value={ocrStatus.progress} className="w-full" />
              )}

              {/* OCR結果サマリー */}
              {ocrResult && (
                <Alert>
                  <AlertDescription className="space-y-2">
                    <p className="font-medium">抽出結果:</p>
                    <ul className="text-sm space-y-1">
                      <li>・グレード: {ocrResult.product_grade || '-'}</li>
                      <li>・容器番号: {ocrResult.container_no_start} ～ {ocrResult.container_no_end}</li>
                      <li>・抽出項目数: {ocrResult.extracted_count || 0}</li>
                      <li>・平均信頼度: {((ocrResult.avg_confidence || 0) * 100).toFixed(1)}%</li>
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 操作ボタン */}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => {
            setFiles([]);
            setPreview(null);
            setOcrStatus({ stage: 'idle', progress: 0, message: 'ファイルを選択してください' });
            setOcrResult(null);
          }}
          disabled={files.length === 0}
        >
          クリア
        </Button>
        <Button
          onClick={handleOCRProcess}
          disabled={files.length === 0 || ocrStatus.stage === 'processing'}
        >
          {ocrStatus.stage === 'processing' ? (
            <>
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              処理中...
            </>
          ) : (
            <>
              <Scan className="h-4 w-4 mr-1" />
              OCR処理開始
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
