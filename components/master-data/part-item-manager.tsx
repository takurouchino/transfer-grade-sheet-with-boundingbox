"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus, GripVertical, Edit, Trash2, Save, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

interface PartItem {
  id: string;
  category: string;
  display_name: string;
  field_key: string;
  data_type: string;
  reference_value: string | null;
  source_document: string | null;
  action_type: string | null;
  display_order: number;
}

// グルーピングされた部品情報
interface PartItemGroup {
  prefix: string;
  partName: PartItem | null;
  partNumber: PartItem | null;
  partMaterial: PartItem | null;
  displayOrder: number;
}

interface PartItemManagerProps {
  standardId: string;
}

// グルーピングされた部品情報カード
function PartItemGroupCard({ group, onEdit, onDelete }: { 
  group: PartItemGroup; 
  onEdit: (group: PartItemGroup) => void; 
  onDelete: (group: PartItemGroup) => void; 
}) {
  const partNameValue = group.partName?.reference_value || '-';
  const partNumberValue = group.partNumber?.reference_value || '-';
  const partMaterialValue = group.partMaterial?.reference_value || '-';
  
  return (
    <Card className="mb-2">
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <div className="flex-1 grid grid-cols-4 gap-4 items-center">
            <div>
              <div className="text-xs text-muted-foreground">部品名</div>
              <div className="text-sm font-medium">{partNameValue}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">部品番号</div>
              <div className="font-medium">{partNumberValue}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">部品材質</div>
              <div className="text-sm">{partMaterialValue}</div>
            </div>
            <div className="flex gap-1 justify-end">
              <Button size="sm" variant="ghost" onClick={() => onEdit(group)}>
                <Edit className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onDelete(group)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function PartItemManager({ standardId }: PartItemManagerProps) {
  const [items, setItems] = useState<PartItem[]>([]);
  const [groups, setGroups] = useState<PartItemGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<PartItemGroup | null>(null);
  const [formData, setFormData] = useState({
    partName: '',
    partNumber: '',
    partMaterial: '',
    sourceDocument: 'ミルシート',
  });

  useEffect(() => {
    fetchItems();
  }, [standardId]);

  // field_keyのプレフィックスを抽出（例：shell_part_name → shell）
  const getFieldKeyPrefix = (fieldKey: string): string => {
    const parts = fieldKey.split('_');
    // 最後の部分（part_name, part_number, part_material）を除外
    return parts.slice(0, -2).join('_');
  };

  // アイテムをグルーピング
  const groupItems = (items: PartItem[]): PartItemGroup[] => {
    const groupMap = new Map<string, PartItemGroup>();
    
    items.forEach(item => {
      const prefix = getFieldKeyPrefix(item.field_key);
      
      if (!groupMap.has(prefix)) {
        groupMap.set(prefix, {
          prefix,
          partName: null,
          partNumber: null,
          partMaterial: null,
          displayOrder: item.display_order,
        });
      }
      
      const group = groupMap.get(prefix)!;
      
      if (item.display_name === '部品名') {
        group.partName = item;
      } else if (item.display_name === '部品番号') {
        group.partNumber = item;
      } else if (item.display_name === '部品材質') {
        group.partMaterial = item;
      }
    });
    
    return Array.from(groupMap.values()).sort((a, b) => a.displayOrder - b.displayOrder);
  };

  const fetchItems = async () => {
    try {
      setLoading(true);
      const { supabase } = await import('@/lib/supabase/client');
      
      const { data, error } = await supabase
        .from('part_items')
        .select('*')
        .eq('acceptance_standard_id', standardId)
        .eq('is_active', true)
        .order('display_order');
      
      if (error) throw error;
      
      console.log('📦 取得した部品情報:', data);
      setItems(data || []);
      setGroups(groupItems(data || []));
    } catch (error) {
      console.error('部品情報取得エラー:', error);
      toast.error('部品情報の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  // 新規追加
  const handleAdd = () => {
    setEditingGroup(null);
    setFormData({
      partName: '',
      partNumber: '',
      partMaterial: '',
      sourceDocument: 'ミルシート',
    });
    setDialogOpen(true);
  };

  // 編集
  const handleEdit = (group: PartItemGroup) => {
    setEditingGroup(group);
    setFormData({
      partName: group.partName?.reference_value || '',
      partNumber: group.partNumber?.reference_value || '',
      partMaterial: group.partMaterial?.reference_value || '',
      sourceDocument: group.partName?.source_document || 'ミルシート',
    });
    setDialogOpen(true);
  };

  // 保存
  const handleSave = async () => {
    try {
      if (!formData.partName) {
        toast.error('部品名は必須です');
        return;
      }

      const { supabase } = await import('@/lib/supabase/client');

      if (editingGroup) {
        // 更新：既存の3レコードを更新
        const updates = [];
        
        if (editingGroup.partName) {
          updates.push(
            (supabase as any)
              .from('part_items')
              .update({ 
                reference_value: formData.partName,
                source_document: formData.sourceDocument 
              })
              .eq('id', editingGroup.partName.id)
          );
        }
        
        if (editingGroup.partNumber) {
          updates.push(
            (supabase as any)
              .from('part_items')
              .update({ 
                reference_value: formData.partNumber,
                source_document: formData.sourceDocument 
              })
              .eq('id', editingGroup.partNumber.id)
          );
        }
        
        if (editingGroup.partMaterial) {
          updates.push(
            (supabase as any)
              .from('part_items')
              .update({ 
                reference_value: formData.partMaterial,
                source_document: formData.sourceDocument 
              })
              .eq('id', editingGroup.partMaterial.id)
          );
        }
        
        await Promise.all(updates);
        toast.success('部品情報を更新しました');
      } else {
        // 新規作成：3レコードを一度に作成
        const nextDisplayOrder = items.length > 0 
          ? Math.max(...items.map(i => i.display_order)) + 1 
          : 1;
        
        // field_keyのプレフィックスを生成（部品名から）
        const prefix = formData.partName.toLowerCase().replace(/\s+/g, '_');
        
        const newItems = [
          {
            acceptance_standard_id: standardId,
            category: '部品情報',
            display_name: '部品名',
            field_key: `${prefix}_part_name`,
            data_type: 'TEXT',
            reference_value: formData.partName,
            source_document: formData.sourceDocument,
            action_type: 'comparison',  // 部品名も照合項目
            display_order: nextDisplayOrder,
            is_active: true,
          },
          {
            acceptance_standard_id: standardId,
            category: '部品情報',
            display_name: '部品番号',
            field_key: `${prefix}_part_number`,
            data_type: 'TEXT',
            reference_value: formData.partNumber,
            source_document: formData.sourceDocument,
            action_type: 'transfer',  // 部品番号は転記項目
            display_order: nextDisplayOrder + 1,
            is_active: true,
          },
          {
            acceptance_standard_id: standardId,
            category: '部品情報',
            display_name: '部品材質',
            field_key: `${prefix}_part_material`,
            data_type: 'TEXT',
            reference_value: formData.partMaterial,
            source_document: '材料検査成績表',  // 部品材質は材料検査成績表から読み取る
            action_type: 'comparison',  // 部品材質も照合項目
            display_order: nextDisplayOrder + 2,
            is_active: true,
          },
        ];

        const { error } = await supabase
          .from('part_items')
          .insert(newItems as any);

        if (error) throw error;
        toast.success('部品情報を追加しました');
      }

      setDialogOpen(false);
      fetchItems();

    } catch (error: any) {
      console.error('保存エラー:', error);
      toast.error(`保存に失敗しました: ${error.message}`);
    }
  };

  // 削除（グループ単位）
  const handleDelete = async (group: PartItemGroup) => {
    if (!confirm(`部品「${group.partName?.reference_value}」の情報を削除してもよろしいですか？`)) return;

    try {
      const { supabase } = await import('@/lib/supabase/client');
      
      // グループ内の全レコードを無効化
      const ids = [
        group.partName?.id,
        group.partNumber?.id,
        group.partMaterial?.id,
      ].filter(Boolean);
      
      const { error } = await (supabase as any)
        .from('part_items')
        .update({ is_active: false } as any)
        .in('id', ids);

      if (error) throw error;

      toast.success('部品情報を削除しました');
      fetchItems();

    } catch (error) {
      toast.error('削除に失敗しました');
    }
  };

  if (loading) {
    return <div className="p-8 text-center">読み込み中...</div>;
  }

  return (
    <div className="space-y-4">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          {groups.length}件の部品情報
        </div>
        <Button onClick={handleAdd} size="sm">
          <Plus className="h-4 w-4 mr-1" />
          部品情報を追加
        </Button>
      </div>

      {/* 部品情報リスト（グループ化） */}
      {groups.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground border-2 border-dashed rounded">
          部品情報が登録されていません
        </div>
      ) : (
        <div className="space-y-2">
          {groups.map((group, index) => (
            <PartItemGroupCard
              key={group.prefix}
              group={group}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* 編集ダイアログ */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingGroup ? '部品情報を編集' : '部品情報を追加'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="partName">部品名 *</Label>
              <Input
                id="partName"
                value={formData.partName}
                onChange={(e) => setFormData({ ...formData, partName: e.target.value })}
                placeholder="例: シェル、シェルフランジ"
              />
              <p className="text-xs text-muted-foreground mt-1">
                部品の名称（ミルシートから転記）
              </p>
            </div>

            <div>
              <Label htmlFor="partNumber">部品番号</Label>
              <Input
                id="partNumber"
                value={formData.partNumber}
                onChange={(e) => setFormData({ ...formData, partNumber: e.target.value })}
                placeholder="例: 063-19234"
              />
              <p className="text-xs text-muted-foreground mt-1">
                部品の型番（ミルシートから転記）
              </p>
            </div>

            <div>
              <Label htmlFor="partMaterial">部品材質</Label>
              <Input
                id="partMaterial"
                value={formData.partMaterial}
                onChange={(e) => setFormData({ ...formData, partMaterial: e.target.value })}
                placeholder="例: A5052TD-H32"
              />
              <p className="text-xs text-muted-foreground mt-1">
                マスタに登録された標準材質（検査成績表と照合）
              </p>
            </div>

            <div>
              <Label htmlFor="sourceDocument">読取資料</Label>
              <Select
                value={formData.sourceDocument}
                onValueChange={(value) => setFormData({ ...formData, sourceDocument: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="検査成績表">検査成績表</SelectItem>
                  <SelectItem value="ミルシート">ミルシート</SelectItem>
                  <SelectItem value="材料検査成績表">材料検査成績表</SelectItem>
                </SelectContent>
              </Select>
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
