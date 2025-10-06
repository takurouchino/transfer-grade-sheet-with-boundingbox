"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';

interface CSVImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportComplete: () => void;
}

interface ImportResult {
  success_count: number;
  error_count: number;
  success_records: any[];
  error_records: any[];
}

export function CSVImportModal({ open, onOpenChange, onImportComplete }: CSVImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any[]>([]);
  const [errors, setErrors] = useState<any[]>([]);
  const [importing, setImporting] = useState(false);
  const [mode, setMode] = useState<'create_only' | 'update' | 'upsert'>('create_only');
  const [result, setResult] = useState<ImportResult | null>(null);

  // ファイル選択
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.endsWith('.csv')) {
      toast.error('CSVファイルを選択してください');
      return;
    }

    setFile(selectedFile);

    // CSVをパース
    try {
      const text = await selectedFile.text();
      const Papa = (await import('papaparse')).default;
      
      const parsed = Papa.parse(text, {
        header: true,
        skipEmptyLines: true
      });

      setPreview(parsed.data.slice(0, 10)); // 最初の10行をプレビュー
      
      // 簡易バリデーション
      const validationErrors: any[] = [];
      parsed.data.forEach((row: any, index: number) => {
        if (!row.product_grade) {
          validationErrors.push({
            row: index + 1,
            error: 'product_gradeは必須です'
          });
        }
      });

      setErrors(validationErrors);

    } catch (error) {
      toast.error('CSVファイルの読み込みに失敗しました');
      console.error(error);
    }
  };

  // インポート実行
  const handleImport = async () => {
    if (!file) return;
    if (errors.length > 0) {
      toast.error('エラーを修正してからインポートしてください');
      return;
    }

    try {
      setImporting(true);

      const text = await file.text();
      const Papa = (await import('papaparse')).default;
      const parsed = Papa.parse(text, {
        header: true,
        skipEmptyLines: true
      });

      const response = await fetch('/api/master-data/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: parsed.data,
          mode
        })
      });

      if (!response.ok) throw new Error('インポート失敗');

      const importResult: ImportResult = await response.json();
      setResult(importResult);

      if (importResult.error_count === 0) {
        toast.success(`${importResult.success_count}件のマスタデータをインポートしました`);
        setTimeout(() => {
          onImportComplete();
          handleClose();
        }, 2000);
      } else {
        toast.warning(
          `${importResult.success_count}件成功、${importResult.error_count}件失敗しました`
        );
      }

    } catch (error) {
      console.error('インポートエラー:', error);
      toast.error('インポートに失敗しました');
    } finally {
      setImporting(false);
    }
  };

  // モーダルを閉じる
  const handleClose = () => {
    setFile(null);
    setPreview([]);
    setErrors([]);
    setResult(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>CSVインポート</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* ファイル選択 */}
          {!file && (
            <div className="border-2 border-dashed rounded-lg p-8 text-center">
              <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="mb-4">CSVファイルを選択してください</p>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
                id="csv-file-input"
              />
              <Button onClick={() => document.getElementById('csv-file-input')?.click()}>
                <Upload className="h-4 w-4 mr-1" />
                ファイルを選択
              </Button>
            </div>
          )}

          {/* 選択されたファイル情報 */}
          {file && (
            <Alert>
              <FileText className="h-4 w-4" />
              <AlertTitle>選択されたファイル</AlertTitle>
              <AlertDescription>{file.name}</AlertDescription>
            </Alert>
          )}

          {/* インポートモード選択 */}
          {file && !result && (
            <div className="space-y-2">
              <Label>インポートモード</Label>
              <RadioGroup value={mode} onValueChange={(value: any) => setMode(value)}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="create_only" id="create_only" />
                  <Label htmlFor="create_only" className="font-normal">
                    新規作成のみ（重複はスキップ）
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="upsert" id="upsert" />
                  <Label htmlFor="upsert" className="font-normal">
                    新規作成 + 更新（重複は上書き）
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}

          {/* プレビュー */}
          {preview.length > 0 && !result && (
            <div>
              <h4 className="font-medium mb-2">プレビュー（最初の10行）</h4>
              <div className="border rounded-lg overflow-x-auto max-h-[300px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {Object.keys(preview[0]).slice(0, 5).map((key) => (
                        <TableHead key={key}>{key}</TableHead>
                      ))}
                      <TableHead>...</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.map((row, i) => (
                      <TableRow key={i}>
                        {Object.values(row).slice(0, 5).map((val: any, j) => (
                          <TableCell key={j} className="text-sm">
                            {val?.toString().substring(0, 20) || '-'}
                          </TableCell>
                        ))}
                        <TableCell>...</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* エラー表示 */}
          {errors.length > 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{errors.length}件のエラーが見つかりました</AlertTitle>
              <AlertDescription>
                <ul className="list-disc list-inside mt-2">
                  {errors.slice(0, 5).map((err, i) => (
                    <li key={i} className="text-sm">
                      行{err.row}: {err.error}
                    </li>
                  ))}
                  {errors.length > 5 && (
                    <li className="text-sm">...他{errors.length - 5}件</li>
                  )}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {/* インポート結果 */}
          {result && (
            <div className="space-y-2">
              <Alert className={result.error_count === 0 ? 'border-green-500' : 'border-yellow-500'}>
                {result.error_count === 0 ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                )}
                <AlertTitle>インポート完了</AlertTitle>
                <AlertDescription>
                  <p>成功: {result.success_count}件</p>
                  {result.error_count > 0 && <p>失敗: {result.error_count}件</p>}
                </AlertDescription>
              </Alert>

              {/* エラー詳細 */}
              {result.error_records.length > 0 && (
                <div className="border rounded p-4 max-h-[200px] overflow-y-auto">
                  <h5 className="font-medium mb-2">エラー詳細:</h5>
                  <ul className="text-sm space-y-1">
                    {result.error_records.map((err, i) => (
                      <li key={i} className="text-red-600">
                        行{err.row}: {err.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            {result ? '閉じる' : 'キャンセル'}
          </Button>
          {file && !result && (
            <Button onClick={handleImport} disabled={errors.length > 0 || importing}>
              {importing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  インポート中...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-1" />
                  インポート実行
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
