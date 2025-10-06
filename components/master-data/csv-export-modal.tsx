"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Download, FileText, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';

interface CSVExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CSVExportModal({ open, onOpenChange }: CSVExportModalProps) {
  const [exporting, setExporting] = useState(false);
  const [activeOnly, setActiveOnly] = useState(true);
  const [format, setFormat] = useState<'csv' | 'template'>('csv');

  // エクスポート実行
  const handleExport = async () => {
    try {
      setExporting(true);

      let url = '/api/master-data/export?';
      if (format === 'template') {
        url = '/api/master-data/template';
      } else {
        url += `active_only=${activeOnly}&format=csv`;
      }

      const response = await fetch(url);
      if (!response.ok) throw new Error('エクスポート失敗');

      // ファイルダウンロード
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = format === 'template' 
        ? 'master-data-template.csv'
        : `master-data-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);

      toast.success('エクスポートが完了しました');
      onOpenChange(false);

    } catch (error) {
      console.error('エクスポートエラー:', error);
      toast.error('エクスポートに失敗しました');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>CSVエクスポート</DialogTitle>
          <DialogDescription>
            マスタデータをCSVファイルとしてダウンロードします
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* エクスポート形式 */}
          <div className="space-y-2">
            <Label>エクスポート形式</Label>
            <RadioGroup value={format} onValueChange={(value: any) => setFormat(value)}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="csv" id="csv" />
                <Label htmlFor="csv" className="font-normal">
                  データをエクスポート
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="template" id="template" />
                <Label htmlFor="template" className="font-normal">
                  空のテンプレートをダウンロード
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* オプション（データエクスポート時のみ） */}
          {format === 'csv' && (
            <div className="space-y-2">
              <Label>対象データ</Label>
              <RadioGroup value={activeOnly ? 'active' : 'all'} onValueChange={(value) => setActiveOnly(value === 'active')}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="active" id="active" />
                  <Label htmlFor="active" className="font-normal">
                    有効なマスタデータのみ
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="all" id="all" />
                  <Label htmlFor="all" className="font-normal">
                    すべてのマスタデータ
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}

          {/* 説明 */}
          <div className="bg-blue-50 p-4 rounded-lg text-sm">
            <p className="font-medium mb-2">📝 エクスポート内容:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>基本情報（グレード、図面番号等）</li>
              <li>測定箇所データ（A～Z、最大26箇所）</li>
              <li>外観検査項目（最大10項目）</li>
              <li>Excel で開ける形式（UTF-8 BOM付き）</li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            キャンセル
          </Button>
          <Button onClick={handleExport} disabled={exporting}>
            {exporting ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                エクスポート中...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-1" />
                ダウンロード
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
