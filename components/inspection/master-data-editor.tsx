"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import { 
  ArrowLeft, 
  Save, 
  Settings,
  ChevronDown,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
  Target,
  Clipboard,
  Database
} from 'lucide-react';
import { 
  getAllTemplates, 
  generateDefaultDimensionSettings,
  ToleranceTemplate,
  MeasurementMethodTemplate,
  FrequencyTemplate
} from '@/lib/data/master-data-service';
import { FieldClassificationManager } from '../master-data/field-classification-manager';
import { FieldClassificationConfig, DEFAULT_FIELD_CLASSIFICATION } from '@/lib/types/field-classification';
import { MeasurementLocationManager } from '../master-data/measurement-location-manager';
import { PartItemManager } from '../master-data/part-item-manager';

interface AcceptanceStandard {
  id: string;
  product_grade: string;
  standard_dimension_drawing: string | null;
  standard_assembly_drawing: string | null;
  shell_part_name: string | null;
  shell_standard_material: string | null;
  shell_flange_part_name: string | null;
  shell_flange_standard_material: string | null;
  cover_ring_part_name: string | null;
  cover_ring_standard_material: string | null;
  dimension_a_method: string | null;
  dimension_a_tolerance: any;
  dimension_a_range: any;
  dimension_a_frequency: string | null;
  dimension_b_method: string | null;
  dimension_b_tolerance: any;
  dimension_b_range: any;
  dimension_b_frequency: string | null;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  
  // 項目分類設定
  field_classification?: FieldClassificationConfig;
}

interface MasterDataEditorProps {
  masterData: AcceptanceStandard | null;
  onSave: (updatedData: AcceptanceStandard) => void;
  onCancel: () => void;
  isNew?: boolean;
}

export function MasterDataEditor({ masterData, onSave, onCancel, isNew = false }: MasterDataEditorProps) {
  const [formData, setFormData] = useState<AcceptanceStandard | null>(null);
  const [templates, setTemplates] = useState<{
    tolerances: ToleranceTemplate[];
    methods: MeasurementMethodTemplate[];
    frequencies: FrequencyTemplate[];
  }>({ tolerances: [], methods: [], frequencies: [] });
  const [loading, setLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['basic', 'part-items', 'field-classification']));

  // 初期化処理
  useEffect(() => {
    const initializeForm = async () => {
      try {
        // テンプレートデータの取得
        const templateData = await getAllTemplates();
        setTemplates(templateData);

        // フォームデータの初期化
        if (masterData) {
          // field_classificationがJSONString の場合はパースする
          let fieldClassification = DEFAULT_FIELD_CLASSIFICATION;
          if (masterData.field_classification) {
            try {
              fieldClassification = typeof masterData.field_classification === 'string' 
                ? JSON.parse(masterData.field_classification)
                : masterData.field_classification;
            } catch (parseError) {
              console.warn('field_classification パースエラー:', parseError);
              fieldClassification = DEFAULT_FIELD_CLASSIFICATION;
            }
          }
          
          setFormData({
            ...masterData,
            field_classification: fieldClassification
          });
        } else {
          // 新規作成時はデータベースベースのデフォルト値を使用
          const defaultSettings = await generateDefaultDimensionSettings();
          setFormData({
            id: '',
            product_grade: '',
            standard_dimension_drawing: '',
            standard_assembly_drawing: '',
            shell_part_name: null,
            shell_standard_material: null,
            shell_flange_part_name: null,
            shell_flange_standard_material: null,
            cover_ring_part_name: null,
            cover_ring_standard_material: null,
            ...defaultSettings,
            field_classification: DEFAULT_FIELD_CLASSIFICATION, // デフォルト項目分類
            is_active: true,
            version: 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });
        }
      } catch (error) {
        console.error('初期化エラー:', error);
        toast.error('初期化に失敗しました');
      }
    };

    initializeForm();
  }, [masterData]);

  // フィールド値の更新
  const handleFieldChange = (field: string, value: any) => {
    if (!formData) return;
    
    setFormData(prev => ({
      ...prev!,
      [field]: value
    }));
    setHasChanges(true);
  };

  // ネストされたオブジェクトの更新（公差、範囲など）
  const handleNestedFieldChange = (parentField: string, childField: string, value: any) => {
    if (!formData) return;
    
    setFormData(prev => ({
      ...prev!,
      [parentField]: {
        ...prev![parentField as keyof AcceptanceStandard] as any,
        [childField]: value
      }
    }));
    setHasChanges(true);
  };

  // 項目分類設定の変更
  const handleFieldClassificationChange = (newClassification: FieldClassificationConfig) => {
    if (!formData) return;
    
    setFormData(prev => ({
      ...prev!,
      field_classification: newClassification
    }));
    setHasChanges(true);
  };

  // 保存処理
  const handleSave = async () => {
    if (!formData) {
      toast.error('フォームデータが見つかりません');
      return;
    }
    
    // 必須フィールドの検証
    if (!formData.product_grade?.trim()) {
      toast.error('製品グレードは必須です');
      return;
    }
    
    try {
      setLoading(true);
      console.log('保存開始:', {
        isNew,
        productGrade: formData.product_grade,
        hasFieldClassification: !!formData.field_classification
      });
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      let result;
      if (isNew) {
        // 新規作成
        // acceptance_standardsテーブルに存在するカラムのみを抽出
        const insertData = {
          product_grade: formData.product_grade,
          standard_dimension_drawing: formData.standard_dimension_drawing,
          standard_assembly_drawing: formData.standard_assembly_drawing,
          shell_part_name: formData.shell_part_name,
          shell_standard_material: formData.shell_standard_material,
          shell_flange_part_name: formData.shell_flange_part_name,
          shell_flange_standard_material: formData.shell_flange_standard_material,
          cover_ring_part_name: formData.cover_ring_part_name,
          cover_ring_standard_material: formData.cover_ring_standard_material,
          is_active: formData.is_active,
          version: formData.version,
          created_by: session.user.id,
          updated_by: session.user.id,
          field_classification: formData.field_classification ? JSON.stringify(formData.field_classification) : null
        };
        
        console.log('=== INSERT実行 ===');
        console.log('Insert data keys:', Object.keys(insertData));
        console.log('Insert data (full):', JSON.stringify(insertData, null, 2));
        
        const insertResult: any = await supabase
          .from('acceptance_standards')
          .insert(insertData as any)
          .select()
          .single();

        console.log('=== INSERT結果 ===');
        console.log('insertResult:', insertResult);
        console.log('insertResult.error:', insertResult.error);
        console.log('insertResult.data:', insertResult.data);
        
        if (insertResult.error) {
          console.error('=== INSERT ERROR詳細 ===');
          console.error('Error message:', insertResult.error.message);
          console.error('Error code:', insertResult.error.code);
          console.error('Error details:', insertResult.error.details);
          console.error('Error hint:', insertResult.error.hint);
          console.error('Full error object:', JSON.stringify(insertResult.error, null, 2));
          throw insertResult.error;
        }
        result = insertResult.data;
      } else {
        // 更新
        // acceptance_standardsテーブルに存在するカラムのみを抽出
        const updateData = {
          product_grade: formData.product_grade,
          standard_dimension_drawing: formData.standard_dimension_drawing,
          standard_assembly_drawing: formData.standard_assembly_drawing,
          shell_part_name: formData.shell_part_name,
          shell_standard_material: formData.shell_standard_material,
          shell_flange_part_name: formData.shell_flange_part_name,
          shell_flange_standard_material: formData.shell_flange_standard_material,
          cover_ring_part_name: formData.cover_ring_part_name,
          cover_ring_standard_material: formData.cover_ring_standard_material,
          is_active: formData.is_active,
          version: formData.version,
          updated_at: new Date().toISOString(),
          updated_by: session.user.id,
          field_classification: formData.field_classification ? JSON.stringify(formData.field_classification) : null
        };
        
        console.log('=== UPDATE実行 ===');
        console.log('Update data keys:', Object.keys(updateData));
        console.log('Update data (full):', JSON.stringify(updateData, null, 2));
        console.log('Update target id:', formData.id);
        
        const updateResult: any = await supabase
          .from('acceptance_standards')
          .update(updateData as any)
          .eq('id', formData.id)
          .select()
          .single();

        console.log('=== UPDATE結果 ===');
        console.log('updateResult:', updateResult);
        console.log('updateResult.error:', updateResult.error);
        console.log('updateResult.data:', updateResult.data);
        
        if (updateResult.error) {
          console.error('=== UPDATE ERROR詳細 ===');
          console.error('Error message:', updateResult.error.message);
          console.error('Error code:', updateResult.error.code);
          console.error('Error details:', updateResult.error.details);
          console.error('Error hint:', updateResult.error.hint);
          console.error('Full error object:', JSON.stringify(updateResult.error, null, 2));
          throw updateResult.error;
        }
        result = updateResult.data;
      }

      setHasChanges(false);
      onSave(result as any);
      
      toast.success(isNew ? 'マスタデータが作成されました' : 'マスタデータが更新されました');

    } catch (error: any) {
      console.error('=== CATCH ERROR ===');
      console.error('Save error:', error);
      console.error('Error type:', typeof error);
      console.error('Error constructor:', error?.constructor?.name);
      console.error('Error keys:', Object.keys(error || {}));
      console.error('Error as JSON:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
      console.error('Error details:', {
        message: error?.message,
        code: error?.code,
        details: error?.details,
        hint: error?.hint,
        formData: formData ? Object.keys(formData) : 'null'
      });
      
      // エラーメッセージの構築
      let errorMessage = 'unknown error';
      if (error?.message) {
        errorMessage = error.message;
      } else if (error?.details) {
        errorMessage = error.details;
      } else if (error?.hint) {
        errorMessage = error.hint;
      } else if (typeof error === 'string') {
        errorMessage = error;
      } else if (error?.code) {
        errorMessage = `Error code: ${error.code}`;
      }
      
      console.error('Final error message:', errorMessage);
      toast.error(`保存中にエラーが発生しました: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  // セクションの開閉
  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  // ローディング中の表示
  if (!formData) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-3" />
        <p className="text-muted-foreground">初期化中...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ヘッダー */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings className="h-5 w-5" />
                {isNew ? '新規マスタデータ作成' : 'マスタデータ編集'}
              </CardTitle>
              <CardDescription>
                受入規格標準書の管理・編集
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {hasChanges && (
                <Badge variant="outline">未保存の変更あり</Badge>
              )}
              <Button
                onClick={handleSave}
                disabled={loading || !hasChanges || !formData.product_grade}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    保存中...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-1" />
                    保存
                  </>
                )}
              </Button>
              <Button variant="outline" onClick={onCancel}>
                <ArrowLeft className="h-4 w-4 mr-1" />
                戻る
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* 基本情報 */}
      <Card>
        <Collapsible 
          open={expandedSections.has('basic')} 
          onOpenChange={() => toggleSection('basic')}
        >
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">基本情報</CardTitle>
                {expandedSections.has('basic') ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="product_grade">グレード *</Label>
                  <Input
                    id="product_grade"
                    value={formData.product_grade}
                    onChange={(e) => handleFieldChange('product_grade', e.target.value)}
                    placeholder="例: NM-810FC"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="is_active">ステータス</Label>
                  <Select 
                    value={formData.is_active ? 'active' : 'inactive'} 
                    onValueChange={(value) => handleFieldChange('is_active', value === 'active')}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">有効</SelectItem>
                      <SelectItem value="inactive">無効</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="standard_dimension_drawing">寸法図面番号</Label>
                  <Input
                    id="standard_dimension_drawing"
                    value={formData.standard_dimension_drawing || ''}
                    onChange={(e) => handleFieldChange('standard_dimension_drawing', e.target.value)}
                    placeholder="例: DWG-810FC-001"
                  />
                </div>
                <div>
                  <Label htmlFor="standard_assembly_drawing">組立図面番号</Label>
                  <Input
                    id="standard_assembly_drawing"
                    value={formData.standard_assembly_drawing || ''}
                    onChange={(e) => handleFieldChange('standard_assembly_drawing', e.target.value)}
                    placeholder="例: ASM-810FC-001"
                  />
                </div>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* 部品情報管理 */}
      <Card>
        <Collapsible 
          open={expandedSections.has('part-items')} 
          onOpenChange={() => toggleSection('part-items')}
        >
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">部品情報</CardTitle>
                {expandedSections.has('part-items') ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
              <CardDescription className="mt-1">
                各部品の部品名・部品番号・材質を設定します（動的管理）
              </CardDescription>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent>
              {formData?.id ? (
                <PartItemManager standardId={formData.id} />
              ) : (
                <div className="text-sm text-gray-500 p-4 text-center">
                  マスタを保存後に部品情報を設定できます
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* 寸法検査基準 */}
      <Card>
        <Collapsible 
          open={expandedSections.has('dimensions')} 
          onOpenChange={() => toggleSection('dimensions')}
        >
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <div>
                <CardTitle className="text-base">寸法検査基準</CardTitle>
                  <CardDescription className="mt-1">
                    測定箇所、測定方法、測定範囲、検査頻度を設定します
                  </CardDescription>
                </div>
                {expandedSections.has('dimensions') ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent>
              {formData?.id ? (
                <>
                  <div className="text-xs text-gray-600 mb-2">
                    マスタID: {formData.id}
                  </div>
                  <MeasurementLocationManager standardId={formData.id} />
                </>
              ) : (
                <div className="text-sm text-gray-500 p-4 text-center">
                  マスタを保存後に測定箇所を設定できます
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* 項目分類設定セクション */}
      <Card>
        <Collapsible 
          open={expandedSections.has('field-classification')} 
          onOpenChange={() => toggleSection('field-classification')}
        >
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    項目分類設定
                  </CardTitle>
                  <CardDescription className="mt-1">
                    各項目を照合・転記・手動入力に分類
                  </CardDescription>
                </div>
                {expandedSections.has('field-classification') ? 
                  <ChevronDown className="h-4 w-4" /> : 
                  <ChevronRight className="h-4 w-4" />
                }
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent>
                  <FieldClassificationManager
                currentClassification={formData.field_classification || DEFAULT_FIELD_CLASSIFICATION}
                    onClassificationChange={handleFieldClassificationChange}
                    disabled={loading}
                  />
              </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
}