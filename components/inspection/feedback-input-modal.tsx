"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { MessageSquare, Save, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface FeedbackInputModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fieldName: string;
  originalValue: any;
  correctedValue: any;
  onSave: (feedback: FeedbackData) => void;
}

interface FeedbackData {
  reason: string;
  description: string;
  detail: string;
  suggestion: string;
}

const FEEDBACK_REASONS = [
  { value: 'ocr_misrecognition', label: 'OCR誤認識（文字が間違って読み取られた）' },
  { value: 'ocr_not_detected', label: 'OCR未検出（文字が検出されなかった）' },
  { value: 'master_data_error', label: 'マスタデータ誤り（マスタ側のデータが誤っている）' },
  { value: 'document_quality', label: '帳票品質不良（元の帳票が不鮮明）' },
  { value: 'measurement_error', label: '測定値誤記（帳票自体に誤記がある）' },
  { value: 'other', label: 'その他' },
];

export function FeedbackInputModal({
  open,
  onOpenChange,
  fieldName,
  originalValue,
  correctedValue,
  onSave
}: FeedbackInputModalProps) {
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [detail, setDetail] = useState('');
  const [suggestion, setSuggestion] = useState('');

  const handleSave = () => {
    if (!reason) {
      toast.error('修正理由を選択してください');
      return;
    }

    if (!description) {
      toast.error('修正内容の説明を入力してください');
      return;
    }

    const feedback: FeedbackData = {
      reason,
      description,
      detail,
      suggestion
    };

    onSave(feedback);
    onOpenChange(false);
    
    // フォームをリセット
    setReason('');
    setDescription('');
    setDetail('');
    setSuggestion('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            フィードバック入力
          </DialogTitle>
          <DialogDescription>
            AI精度改善のため、修正内容を記録します
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* 修正内容サマリー */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-sm font-medium mb-2">修正内容:</p>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">項目:</span>
                <span className="ml-2 font-medium">{fieldName}</span>
              </div>
              <div>
                <span className="text-muted-foreground">修正前:</span>
                <span className="ml-2 font-medium">{originalValue || '-'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">修正後:</span>
                <span className="ml-2 font-medium text-blue-600">{correctedValue}</span>
              </div>
            </div>
          </div>

          {/* 修正理由（必須） */}
          <div className="space-y-2">
            <Label htmlFor="reason">修正理由 *</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger id="reason">
                <SelectValue placeholder="修正理由を選択してください" />
              </SelectTrigger>
              <SelectContent>
                {FEEDBACK_REASONS.map(r => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 修正内容の説明（必須） */}
          <div className="space-y-2">
            <Label htmlFor="description">修正内容の説明 *</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="例: 「0」を「2」と誤認識していた"
              rows={3}
            />
          </div>

          {/* 詳細説明（任意） */}
          <div className="space-y-2">
            <Label htmlFor="detail">詳細説明（任意）</Label>
            <Textarea
              id="detail"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="例: 帳票の印字が薄く、数字が不鮮明だった"
              rows={2}
            />
          </div>

          {/* 改善提案（任意） */}
          <div className="space-y-2">
            <Label htmlFor="suggestion">改善提案（任意）</Label>
            <Textarea
              id="suggestion"
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              placeholder="例: 画像の前処理（コントラスト調整）を強化してほしい"
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <X className="h-4 w-4 mr-1" />
            キャンセル
          </Button>
          <Button onClick={handleSave}>
            <Save className="h-4 w-4 mr-1" />
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
