"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { ArrowRight, CheckCircle, Loader2 } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useRouter } from 'next/navigation';

/**
 * 新規検査記録作成ウィザード v2
 * 正しいフロー: マスタ選択 → 検査記録作成 → ファイルアップロード
 */
export function NewInspectionWizardV2() {
  const router = useRouter();
  const [masters, setMasters] = useState<any[]>([]);
  const [loadingMasters, setLoadingMasters] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedMaster, setSelectedMaster] = useState<any>(null);
  const [inspectorName, setInspectorName] = useState('');
  const [inspectionDate, setInspectionDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [creating, setCreating] = useState(false);

  // マスタ一覧取得
  useEffect(() => {
    fetchMasters();
  }, []);

  const fetchMasters = async () => {
    try {
      setLoadingMasters(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data, error } = await supabase
        .from('acceptance_standards')
        .select(`
          id,
          product_grade,
          standard_dimension_drawing,
          standard_assembly_drawing,
          measurement_locations!inner(id),
          appearance_inspection_items!inner(id),
          part_items!inner(id)
        `)
        .eq('is_active', true)
        .order('product_grade');

      if (error) throw error;

      // 測定箇所・外観項目・部品情報の数を集計
      const enrichedMasters = (data || []).map((m: any) => ({
        ...m,
        measurement_count: m.measurement_locations?.length || 0,
        appearance_count: m.appearance_inspection_items?.length || 0,
        part_items_count: m.part_items?.length || 0
      }));

      setMasters(enrichedMasters);

    } catch (error) {
      console.error('マスタ取得エラー:', error);
      toast.error('マスタデータの取得に失敗しました');
    } finally {
      setLoadingMasters(false);
    }
  };

  // マスタ選択時
  const handleMasterSelect = (grade: string) => {
    setSelectedGrade(grade);
    const master = masters.find(m => m.product_grade === grade);
    setSelectedMaster(master);
  };

  // 検査記録作成
  const handleCreateRecord = async () => {
    if (!selectedGrade) {
      toast.error('マスタを選択してください');
      return;
    }

    try {
      setCreating(true);

      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast.error('認証が必要です');
        return;
      }

      // 検査記録を作成（マスタと紐付け）
      const response = await fetch('/api/inspection-records', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          product_grade: selectedGrade,
          inspector_name: inspectorName || null,
          inspection_date: inspectionDate
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || '検査記録の作成に失敗しました');
      }

      const result = await response.json();
      
      toast.success('検査記録が作成されました');
      
      // 検査記録詳細画面に遷移
      router.push(`/dashboard/inspection-records/${result.record.id}`);

    } catch (error: any) {
      console.error('検査記録作成エラー:', error);
      toast.error(error.message || '検査記録の作成に失敗しました');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 p-6">
      <Card>
        <CardHeader>
          <CardTitle>新規検査記録を作成</CardTitle>
          <CardDescription>
            Step 1: 検査するマスタ（製品グレード）を選択してください
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Step 1: マスタ選択 */}
          <div className="space-y-2">
            <Label htmlFor="master-select" className="text-base font-semibold">
              1. マスタ選択 *
            </Label>
            <Select value={selectedGrade} onValueChange={handleMasterSelect}>
              <SelectTrigger id="master-select" className="w-full">
                <SelectValue placeholder="製品グレードを選択してください" />
              </SelectTrigger>
              <SelectContent>
                {loadingMasters ? (
                  <div className="p-4 text-center">
                    <Loader2 className="h-4 w-4 animate-spin mx-auto" />
                  </div>
                ) : masters.length === 0 ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    マスタデータが登録されていません
                  </div>
                ) : (
                  masters.map((master) => (
                    <SelectItem key={master.id} value={master.product_grade}>
                      <div className="flex items-center gap-4">
                        <span className="font-medium">{master.product_grade}</span>
                        <span className="text-xs text-muted-foreground">
                          測定{master.measurement_count}箇所 / 外観{master.appearance_count}項目
                        </span>
                      </div>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {/* 選択されたマスタの詳細 */}
          {selectedMaster && (
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="pt-6">
                <h4 className="font-semibold mb-3">選択されたマスタ情報:</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">製品グレード:</span>
                    <p className="font-medium">{selectedMaster.product_grade}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">寸法図面番号:</span>
                    <p className="font-medium">{selectedMaster.standard_dimension_drawing || '-'}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">測定箇所数:</span>
                    <p className="font-medium">{selectedMaster.measurement_count}箇所</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">外観検査項目数:</span>
                    <p className="font-medium">{selectedMaster.appearance_count}項目</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 2: 検査情報入力 */}
          <div className="space-y-4">
            <Label className="text-base font-semibold">
              2. 検査情報
            </Label>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="inspector-name">検査者名</Label>
                <Input
                  id="inspector-name"
                  value={inspectorName}
                  onChange={(e) => setInspectorName(e.target.value)}
                  placeholder="検査太郎"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inspection-date">検査日</Label>
                <Input
                  id="inspection-date"
                  type="date"
                  value={inspectionDate}
                  onChange={(e) => setInspectionDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* 説明 */}
          <div className="bg-gray-50 p-4 rounded-lg text-sm space-y-2">
            <p className="font-medium">📝 次のステップ:</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>検査記録が作成されます（マスタと紐付き）</li>
              <li>検査成績表・ミルシート・材料検査表をアップロード</li>
              <li>OCR処理を実行（選択したマスタに基づいて抽出）</li>
              <li>結果を確認・修正して保存</li>
            </ol>
          </div>

          {/* 作成ボタン */}
          <div className="flex justify-end">
            <Button
              onClick={handleCreateRecord}
              disabled={!selectedGrade || creating}
              size="lg"
            >
              {creating ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  作成中...
                </>
              ) : (
                <>
                  検査記録を開始
                  <ArrowRight className="h-5 w-5 ml-2" />
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
