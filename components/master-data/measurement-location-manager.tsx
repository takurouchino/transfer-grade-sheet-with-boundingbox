"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Plus, GripVertical, Edit, Trash2, Save, X } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface MeasurementLocation {
  id: string;
  code: string;
  name: string;
  method?: string;
  tolerance?: { plus: number; minus: number };
  range?: { min: number; max: number };
  frequency?: string;
  display_order: number;
}

interface MeasurementLocationManagerProps {
  standardId: string;
}

// ソート可能なアイテムコンポーネント
function SortableItem({ location, onEdit, onDelete }: any) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: location.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <Card className="mb-2">
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <div {...listeners} className="cursor-move">
              <GripVertical className="h-5 w-5 text-gray-400" />
            </div>
            <div className="flex-1 grid grid-cols-5 gap-4 items-center">
              <div>
                <div className="text-xs text-muted-foreground">コード</div>
                <div className="font-mono font-semibold">{location.code}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">測定箇所名</div>
                <div className="font-medium">{location.name}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">測定方法</div>
                <div className="text-sm">{location.method || '-'}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">測定範囲</div>
                <div className="text-sm">
                  {location.range ? `${location.range.min}～${location.range.max}` : '-'}
                </div>
              </div>
              <div className="flex gap-1 justify-end">
                <Button size="sm" variant="ghost" onClick={() => onEdit(location)}>
                  <Edit className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onDelete(location.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function MeasurementLocationManager({ standardId }: MeasurementLocationManagerProps) {
  const [locations, setLocations] = useState<MeasurementLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<MeasurementLocation | null>(null);
  const [formData, setFormData] = useState<Partial<MeasurementLocation>>({});

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    fetchLocations();
  }, [standardId]);

  // コード自動生成関数
  const generateNextCode = (currentCount: number): string => {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (currentCount < 26) {
      return alphabet[currentCount];
    }
    // 26以降はAA, AB, AC...
    const firstChar = alphabet[Math.floor(currentCount / 26) - 1];
    const secondChar = alphabet[currentCount % 26];
    return firstChar + secondChar;
  };

  const fetchLocations = async () => {
    try {
      setLoading(true);
      console.log('📍 測定箇所取得開始 - standardId:', standardId);
      
      if (!standardId) {
        console.error('📍 standardIdが空です！');
        return;
      }
      
      // Supabaseクライアントを使用してデータを取得（認証込み）
      const { supabase } = await import('@/lib/supabase/client');
      
      const { data, error } = await supabase
        .from('measurement_locations')
        .select('*')
        .eq('acceptance_standard_id', standardId)
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      
      if (error) {
        console.error('📍 Supabase Error:', error);
        toast.error(`測定箇所の取得に失敗: ${error.message}`);
        return;
      }

      console.log('📍 取得した測定箇所:', data?.length, '件', data);
      setLocations(data || []);
      
      if (data && data.length > 0) {
        toast.success(`${data.length}件の測定箇所を取得しました`);
      }
    } catch (error: any) {
      console.error('📍 測定箇所取得エラー:', error);
      toast.error('測定箇所の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  // ドラッグ終了時
  const handleDragEnd = async (event: any) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      const oldIndex = locations.findIndex(l => l.id === active.id);
      const newIndex = locations.findIndex(l => l.id === over.id);

      const newLocations = arrayMove(locations, oldIndex, newIndex);
      setLocations(newLocations);

      // display_orderを更新
      const updates = newLocations.map((loc, index) => ({
        id: loc.id,
        display_order: index + 1
      }));

      try {
        const { supabase } = await import('@/lib/supabase/client');
        
        // 並び順を一括更新
        for (const update of updates) {
          await supabase
            .from('measurement_locations')
            .update({ display_order: update.display_order } as any)
            .eq('id', update.id);
        }

        toast.success('並び順を更新しました');
      } catch (error) {
        console.error('並び順更新エラー:', error);
        toast.error('並び順の更新に失敗しました');
        fetchLocations(); // 元に戻す
      }
    }
  };

  // 新規追加ダイアログを開く
  const handleAdd = () => {
    // 次のコードを自動生成
    const usedCodes = new Set(locations.map(l => l.code));
    const codes = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const nextCode = codes.find(c => !usedCodes.has(c)) || 'A';

    setEditingLocation(null);
    setFormData({
      code: nextCode,
      name: '',
      display_order: locations.length + 1
    });
    setDialogOpen(true);
  };

  // 編集ダイアログを開く
  const handleEdit = (location: MeasurementLocation) => {
    setEditingLocation(location);
    setFormData(location);
    setDialogOpen(true);
  };

  // 保存
  const handleSave = async () => {
    try {
      if (!formData.name) {
        toast.error('名称は必須です');
        return;
      }

      const { supabase } = await import('@/lib/supabase/client');

      if (editingLocation) {
        // 更新
        const { error } = await supabase
          .from('measurement_locations')
          .update(formData as any)
          .eq('id', editingLocation.id);

        if (error) {
          console.error('更新エラー:', error);
          throw error;
        }
        toast.success('測定箇所を更新しました');
      } else {
        // 新規作成
        const { error } = await supabase
          .from('measurement_locations')
          .insert({
            acceptance_standard_id: standardId,
            ...formData
          } as any);

        if (error) {
          console.error('作成エラー:', error);
          throw error;
        }
        toast.success('測定箇所を追加しました');
      }

      setDialogOpen(false);
      fetchLocations();

    } catch (error: any) {
      console.error('保存エラー:', error);
      toast.error(`保存に失敗しました: ${error.message}`);
    }
  };

  // 削除
  const handleDelete = async (id: string) => {
    if (!confirm('この測定箇所を削除してもよろしいですか？')) return;

    try {
      const { supabase } = await import('@/lib/supabase/client');
      
      const { error } = await supabase
        .from('measurement_locations')
        .update({ is_active: false } as any)
        .eq('id', id);

      if (error) {
        console.error('削除エラー:', error);
        throw error;
      }

      toast.success('測定箇所を削除しました');
      fetchLocations();

    } catch (error: any) {
      console.error('削除エラー:', error);
      toast.error(`削除に失敗しました: ${error.message}`);
    }
  };

  if (loading) {
    return <div className="p-8 text-center">読み込み中...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">測定箇所一覧</h3>
        <Button onClick={handleAdd}>
          <Plus className="h-4 w-4 mr-1" />
          測定箇所を追加
        </Button>
      </div>

      {/* 測定箇所リスト（ドラッグ&ドロップ対応） */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={locations.map(l => l.id)} strategy={verticalListSortingStrategy}>
          {locations.map(location => (
            <SortableItem
              key={location.id}
              location={location}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </SortableContext>
      </DndContext>

      {locations.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            測定箇所が登録されていません。「測定箇所を追加」ボタンから登録してください。
          </CardContent>
        </Card>
      )}

      {/* 追加/編集ダイアログ */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingLocation ? '測定箇所を編集' : '測定箇所を追加'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* コードは自動生成されるため非表示 */}
            <div>
              <Label>測定箇所名 *</Label>
              <Input
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="例: 外径、内径、高さ"
              />
              <p className="text-xs text-muted-foreground mt-1">
                コードは自動生成されます（{formData.code || '自動割当'}）
              </p>
            </div>

            <div>
              <Label>測定方法</Label>
              <Input
                value={formData.method || ''}
                onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                placeholder="外径測定器"
              />
            </div>

            <div>
              <Label>測定頻度</Label>
              <Select
                value={formData.frequency || ''}
                onValueChange={(value) => setFormData({ ...formData, frequency: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="選択してください" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="全数">全数</SelectItem>
                  <SelectItem value="抜取">抜取</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>範囲 最小値</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.range?.min || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    range: { ...formData.range, min: parseFloat(e.target.value) || 0, max: formData.range?.max || 0 }
                  })}
                  placeholder="12.75"
                />
              </div>
              <div>
                <Label>範囲 最大値</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.range?.max || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    range: { min: formData.range?.min || 0, max: parseFloat(e.target.value) || 0 }
                  })}
                  placeholder="13.00"
                />
              </div>
            </div>

          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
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
    </div>
  );
}
