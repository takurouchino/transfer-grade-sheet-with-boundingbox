"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DeleteConfirmationDialog } from '@/components/ui/delete-confirmation-dialog';
import { toast } from 'sonner';
import { 
  Search, 
  Filter, 
  Plus, 
  PlayCircle,
  Edit,
  FileText,
  Settings,
  ChevronDown,
  ChevronRight,
  Loader2,
  RefreshCw,
  Target,
  Clipboard,
  FileImage,
  Upload,
  Trash2,
  MoreVertical
} from 'lucide-react';

interface MeasurementLocation {
  id: string;
  acceptance_standard_id: string;
  code: string;
  name: string;
  method: string | null;
  tolerance: any;
  range: any;
  frequency: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface AppearanceInspectionItem {
  id: string;
  acceptance_standard_id: string;
  code: string;
  name: string;
  criteria: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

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
  hex_socket_bolt_part_name?: string | null;
  hex_socket_bolt_standard_material?: string | null;
  
  // リレーション
  measurement_locations?: MeasurementLocation[];
  appearance_inspection_items?: AppearanceInspectionItem[];
  
  is_active: boolean | null;
  version: number | null;
  created_at: string | null;
  updated_at: string | null;
}

interface MasterDataDashboardProps {
  onStartInspection: (masterData: AcceptanceStandard) => void;
  onEditMaster: (masterData: AcceptanceStandard) => void;
  onNewMaster: () => void;
  onImportFromImage?: () => void;
}

// ステータス表示用のカスタムBadge
const StatusBadge = ({ type, children }: { type: 'comparison-incomplete' | 'comparison-complete' | 'transfer-incomplete' | 'transfer-complete' | 'material-incomplete' | 'material-normal' | 'material-error', children: React.ReactNode }) => {
  const getStyles = () => {
    switch (type) {
      case 'comparison-incomplete':
        return 'bg-transparent text-gray-600 border border-gray-300'; // 着色なし
      case 'comparison-complete':
        return 'bg-green-100 text-green-800 border border-green-200'; // 現在の緑
      case 'transfer-incomplete':
        return 'bg-transparent text-gray-600 border border-gray-300'; // 着色なし
      case 'transfer-complete':
        return 'bg-green-600 text-white border border-green-600'; // 濃い緑
      case 'material-incomplete':
        return 'bg-transparent text-gray-600 border border-gray-300'; // 灰色
      case 'material-normal':
        return 'bg-green-100 text-green-800 border border-green-200'; // 緑
      case 'material-error':
        return 'bg-red-100 text-red-800 border border-red-200'; // 赤
      default:
        return 'bg-gray-100 text-gray-600 border border-gray-300';
    }
  };

  return (
    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStyles()}`}>
      {children}
    </span>
  );
};

export function MasterDataDashboard({ onStartInspection, onEditMaster, onNewMaster, onImportFromImage }: MasterDataDashboardProps) {
  const [masterData, setMasterData] = useState<AcceptanceStandard[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('active');
  const [refreshing, setRefreshing] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  
  // 削除機能の状態
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingMaster, setDeletingMaster] = useState<AcceptanceStandard | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteUsageInfo, setDeleteUsageInfo] = useState<{
    isInUse: boolean;
    count: number;
    sampleItems: string[];
  } | null>(null);

  // マスタデータの取得
  const fetchMasterData = async () => {
    try {
      setLoading(true);
      console.log('=== マスタデータ取得開始 ===');
      const { supabase } = await import('@/lib/supabase/client');
      
      console.log('セッション確認中...');
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error('セッション取得エラー:', sessionError);
        throw new Error(`認証エラー: ${sessionError.message}`);
      }
      
      if (!session) {
        console.error('セッションが存在しません');
        throw new Error('認証トークンが必要です。ログインしてください。');
      }
      
      console.log('セッション確認完了:', {
        userId: session.user?.id,
        email: session.user?.email
      });

      console.log('データベースクエリ実行中...');
      let query = supabase
        .from('acceptance_standards')
        .select(`
          *,
          measurement_locations(
            id,
            code,
            name,
            method,
            tolerance,
            range,
            frequency,
            display_order,
            is_active
          ),
          appearance_inspection_items(
            id,
            code,
            name,
            criteria,
            display_order,
            is_active
          ),
          part_items(
            id,
            category,
            display_name,
            field_key,
            data_type,
            reference_value,
            source_document,
            action_type,
            display_order,
            is_active
          )
        `)
        .order('updated_at', { ascending: false });

      // ステータスフィルタ
      if (statusFilter === 'active') {
        query = query.eq('is_active', true);
        console.log('フィルタ: 有効なマスタデータのみ');
      } else if (statusFilter === 'inactive') {
        query = query.eq('is_active', false);
        console.log('フィルタ: 無効なマスタデータのみ');
      } else {
        console.log('フィルタ: 全てのマスタデータ');
      }

      const { data, error } = await query;

      if (error) {
        console.error('Supabase エラー詳細:', JSON.stringify(error, null, 2));
        console.error('エラーオブジェクト全体:', error);
        throw new Error(`マスタデータの取得に失敗しました: ${error.message || JSON.stringify(error)}`);
      }
      
      if (!data) {
        console.warn('データがnullまたはundefinedです');
        setMasterData([]);
        return;
      }

      console.log(`マスタデータ取得成功: ${data?.length || 0}件`);
      console.log('取得したマスタデータ:', data);
      
      // データをソート：測定箇所と外観検査項目をdisplay_orderでソート
      const sortedData = (data || []).map((standard: any) => ({
        ...standard,
        measurement_locations: (standard.measurement_locations || []).sort(
          (a: MeasurementLocation, b: MeasurementLocation) => a.display_order - b.display_order
        ),
        appearance_inspection_items: (standard.appearance_inspection_items || []).sort(
          (a: AppearanceInspectionItem, b: AppearanceInspectionItem) => a.display_order - b.display_order
        )
      }));
      
      // NM-810FCの詳細ログ
      const nm810fc = sortedData?.find(d => d.product_grade === 'NM-810FC');
      if (nm810fc) {
        console.log('NM-810FC詳細データ:', {
          version: nm810fc.version,
          updated_at: nm810fc.updated_at,
          measurement_locations_count: nm810fc.measurement_locations?.length || 0,
          appearance_items_count: nm810fc.appearance_inspection_items?.length || 0,
          measurement_locations: nm810fc.measurement_locations
        });
      }
      
      setMasterData(sortedData as AcceptanceStandard[]);

    } catch (error: any) {
      console.error('Master data fetch error:', error);
      console.error('エラーの型:', typeof error);
      console.error('エラーのJSON:', JSON.stringify(error, null, 2));
      toast.error(`マスタデータ取得エラー: ${error?.message || String(error)}`);
    } finally {
      setLoading(false);
      console.log('=== マスタデータ取得完了 ===');
    }
  };

  // 初回ロード・フィルタ変更時の取得
  useEffect(() => {
    fetchMasterData();
  }, [statusFilter]);

  // 手動リフレッシュ（強制更新）
  const handleRefresh = async () => {
    setRefreshing(true);
    console.log('=== 強制リフレッシュ開始 ===');
    
    // キャッシュクリア
    setMasterData([]);
    
    // 少し待ってから再取得
    await new Promise(resolve => setTimeout(resolve, 200));
    await fetchMasterData();
    
    setRefreshing(false);
    toast.success('マスタデータを強制更新しました');
  };

  // 削除確認ダイアログを開く
  const handleDeleteClick = async (master: AcceptanceStandard) => {
    try {
      setDeletingMaster(master);
      
      // 使用中チェック
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証が必要です');
      }

      const { data: usageData } = await supabase
        .from('acceptance_inspection_records')
        .select('id, record_title')
        .eq('product_grade', master.product_grade)
        .limit(5);

      const isInUse = Boolean(usageData && usageData.length > 0);
      setDeleteUsageInfo({
        isInUse,
        count: usageData?.length || 0,
        sampleItems: usageData?.map(record => (record as any).record_title || `記録 ${(record as any).id}`) || []
      });

      setDeleteDialogOpen(true);

    } catch (error: any) {
      console.error('削除チェックエラー:', error);
      toast.error(`削除チェックに失敗しました: ${error.message}`);
    }
  };

  // 削除実行
  const handleDeleteConfirm = async () => {
    if (!deletingMaster) return;

    try {
      setDeleteLoading(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証が必要です');
      }

      console.log('削除API呼び出し開始:', deletingMaster.id);
      
      const response = await fetch('/api/master-data/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          master_id: deletingMaster.id
        })
      });

      console.log('削除APIレスポンス:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('削除API エラーレスポンス:', errorText);
        
        // HTMLが返された場合の処理
        if (errorText.includes('<!DOCTYPE')) {
          throw new Error(`削除APIが見つかりません (${response.status})`);
        }
        
        try {
          const errorJson = JSON.parse(errorText);
          throw new Error(errorJson.error || '削除に失敗しました');
        } catch (parseError) {
          throw new Error(`削除処理エラー: ${response.status} ${response.statusText}`);
        }
      }

      const result = await response.json();
      console.log('削除API結果:', result);

      if (!result.success) {
        throw new Error(result.error || '削除に失敗しました');
      }

      // UI更新
      setMasterData(prev => prev.filter(m => m.id !== deletingMaster.id));
      toast.success(result.message);
      
      // ダイアログを閉じる
      setDeleteDialogOpen(false);
      setDeletingMaster(null);
      setDeleteUsageInfo(null);

    } catch (error: any) {
      console.error('削除エラー:', error);
      toast.error(`削除エラー: ${error.message}`);
    } finally {
      setDeleteLoading(false);
    }
  };

  // 削除ダイアログを閉じる
  const handleDeleteCancel = () => {
    setDeleteDialogOpen(false);
    setDeletingMaster(null);
    setDeleteUsageInfo(null);
  };

  // フィルタリング済みデータ
  const filteredMasterData = masterData.filter(master => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    return (
      master.product_grade?.toLowerCase().includes(searchLower) ||
      master.shell_standard_material?.toLowerCase().includes(searchLower) ||
      master.standard_dimension_drawing?.toLowerCase().includes(searchLower)
    );
  });

  // アコーディオンの開閉
  const toggleExpanded = (id: string) => {
    const newExpanded = new Set(expandedCards);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedCards(newExpanded);
  };

  // 照合項目と転記項目の区別表示
  const renderInspectionItems = (master: AcceptanceStandard) => {
    const measurementSummary = master.measurement_locations && master.measurement_locations.length > 0
      ? `${master.measurement_locations.length}箇所の測定`
      : '測定箇所未設定';
    
    const comparisonItems = [
      { label: 'グレード', value: master.product_grade, type: 'comparison' },
      { label: '寸法測定箇所指定図', value: master.standard_dimension_drawing, type: 'comparison' },
      { label: '組立・部品図番号', value: master.standard_assembly_drawing, type: 'comparison' },
      { label: '容器寸法測定結果', value: measurementSummary, type: 'comparison' }
    ];

    const transferItems = [
      { label: 'シリアルNo', value: '(OCR転記)', type: 'transfer' },
      { label: 'ミルシート製造番号', value: '(OCR転記)', type: 'transfer' },
      { label: '材質', value: master.shell_standard_material, type: 'transfer' }
    ];

    return (
      <div className="space-y-4">
        <div>
          <h4 className="font-medium text-sm text-blue-700 mb-2 flex items-center gap-1">
            <Target className="h-4 w-4" />
            照合対象項目
          </h4>
          <div className="grid grid-cols-1 gap-2">
            {comparisonItems.map((item, index) => (
              <div key={index} className="flex justify-between items-center p-2 bg-blue-50 rounded text-sm">
                <span className="font-medium">{item.label}:</span>
                <span className="text-blue-800">{item.value || '未設定'}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="font-medium text-sm text-green-700 mb-2 flex items-center gap-1">
            <Clipboard className="h-4 w-4" />
            転記対象項目
          </h4>
          <div className="grid grid-cols-1 gap-2">
            {transferItems.map((item, index) => (
              <div key={index} className="flex justify-between items-center p-2 bg-green-50 rounded text-sm">
                <span className="font-medium">{item.label}:</span>
                <span className="text-green-800">{item.value || '未設定'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">受入検査 マスタデータ管理</h1>
          <p className="text-muted-foreground">
            受入規格標準書に基づく検査マスタデータの管理と検査記録開始
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
            更新
          </Button>
          <Button onClick={onNewMaster}>
            <Plus className="h-4 w-4 mr-1" />
            新規マスタ
          </Button>
          {onImportFromImage && (
            <Button variant="secondary" onClick={onImportFromImage}>
              <FileImage className="h-4 w-4 mr-1" />
              画像からインポート
            </Button>
          )}
        </div>
      </div>

      {/* フィルタ・検索 */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            {/* 検索 */}
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="グレード、材質、図面番号で検索..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {/* ステータスフィルタ */}
            <div className="w-full md:w-48">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="ステータス" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全て</SelectItem>
                  <SelectItem value="active">有効</SelectItem>
                  <SelectItem value="inactive">無効</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* マスタデータ一覧 */}
      <div className="grid gap-4">
        {loading ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">マスタデータを読み込み中...</p>
            </CardContent>
          </Card>
        ) : filteredMasterData.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">
                {searchTerm ? '検索条件に一致するマスタデータが見つかりません' : 'マスタデータがありません'}
              </p>
              {!searchTerm && (
                <Button onClick={onNewMaster} variant="outline">
                  <Plus className="h-4 w-4 mr-1" />
                  最初のマスタを作成
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          filteredMasterData.map((master) => (
            <Card key={master.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-3">
                      <CardTitle className="text-xl text-blue-700">{master.product_grade}</CardTitle>
                      <StatusBadge type="comparison-incomplete">照合未完了</StatusBadge>
                      <StatusBadge type="transfer-incomplete">転記未完了</StatusBadge>
                      <span className="text-sm text-gray-600">{master.shell_standard_material || '未設定'}</span>
                    </div>
                    <CardDescription className="text-sm">
                      <div className="flex items-center gap-2">
                        <span>更新: {master.updated_at ? new Date(master.updated_at).toLocaleDateString('ja-JP') : '未設定'}</span>
                      </div>
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => onStartInspection(master)}
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      <PlayCircle className="h-4 w-4 mr-1" />
                      記録開始
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => onEditMaster(master)}
                    >
                      <Edit className="h-4 w-4 mr-1" />
                      編集
                    </Button>
                    
                    {/* 削除メニュー */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem 
                          onClick={() => handleDeleteClick(master)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          削除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Collapsible 
                  open={expandedCards.has(master.id)} 
                  onOpenChange={() => toggleExpanded(master.id)}
                >
                  <CollapsibleTrigger className="flex items-center gap-2 w-full text-left p-2 hover:bg-gray-50 rounded">
                    {expandedCards.has(master.id) ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                    <span className="font-medium text-sm">受入規格標準書詳細</span>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* 基本情報 */}
                      <div className="space-y-3">
                        <h4 className="font-medium text-sm text-gray-700">基本情報</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="font-medium">寸法図面番号:</span>
                            <span>{master.standard_dimension_drawing || '未設定'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-medium">組立図面番号:</span>
                            <span>{master.standard_assembly_drawing || '未設定'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-medium">シェル材質:</span>
                            <span>{master.shell_standard_material || '未設定'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-medium">フランジ材質:</span>
                            <span>{master.shell_flange_standard_material || '未設定'}</span>
                          </div>
                        </div>
                      </div>

                      {/* 寸法検査基準（測定箇所） */}
                      <div className="space-y-3">
                        <h4 className="font-medium text-sm text-gray-700">寸法検査基準</h4>
                        {master.measurement_locations && master.measurement_locations.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                            {master.measurement_locations.map((location) => (
                              <div key={location.id} className="p-2 bg-gray-50 rounded border">
                                <div className="font-medium text-blue-700">
                                  {location.code}寸法: {location.name}
                                </div>
                                <div className="text-xs text-gray-600 space-y-1">
                                  <div>測定法: {location.method || '未設定'}</div>
                                  <div>
                                    公差: {location.tolerance ? 
                                      `+${(location.tolerance as any)?.plus || 0}/${(location.tolerance as any)?.minus || 0}` : 
                                      '未設定'
                                    }
                                  </div>
                                  <div>頻度: {location.frequency || '未設定'}</div>
                                  {location.range && (
                                    <div>
                                      範囲: {(location.range as any)?.min}～{(location.range as any)?.max}mm
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-sm text-gray-500">測定箇所が設定されていません</div>
                        )}
                      </div>
                    </div>

                    {/* 受入れ規格標準 */}
                    <div className="mt-6">
                      <Collapsible>
                        <CollapsibleTrigger className="flex items-center gap-2 w-full text-left p-3 hover:bg-gray-50 rounded border">
                          <Settings className="h-4 w-4" />
                          <span className="font-medium text-sm">受入れ規格標準詳細</span>
                          <ChevronDown className="h-4 w-4 ml-auto" />
                        </CollapsibleTrigger>
                        <CollapsibleContent className="mt-3 p-4 border rounded bg-gray-50">
                          {/* 分解数・容器・部材・寸法測定 */}
                          <div className="mb-6">
                            <h4 className="font-medium text-sm text-blue-700 mb-3 flex items-center gap-1">
                              <Target className="h-4 w-4" />
                              分解数・容器・部材・寸法測定
                            </h4>
                            {master.measurement_locations && master.measurement_locations.length > 0 ? (
                              <div className="overflow-x-auto">
                                <table className="w-full text-xs border-collapse border border-gray-300">
                                  <thead>
                                    <tr className="bg-gray-100">
                                      <th className="border border-gray-300 px-2 py-1 text-left">測定箇所</th>
                                      {master.measurement_locations.map((location) => (
                                        <th key={location.id} className="border border-gray-300 px-2 py-1">{location.code}</th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    <tr>
                                      <td className="border border-gray-300 px-2 py-1 font-medium">名称</td>
                                      {master.measurement_locations.map((location) => (
                                        <td key={location.id} className="border border-gray-300 px-2 py-1 text-center">{location.name || '-'}</td>
                                      ))}
                                    </tr>
                                    <tr>
                                      <td className="border border-gray-300 px-2 py-1 font-medium">測定法</td>
                                      {master.measurement_locations.map((location) => (
                                        <td key={location.id} className="border border-gray-300 px-2 py-1 text-center">{location.method || '-'}</td>
                                      ))}
                                    </tr>
                                    <tr>
                                      <td className="border border-gray-300 px-2 py-1 font-medium">公差(mm)</td>
                                      {master.measurement_locations.map((location) => (
                                        <td key={location.id} className="border border-gray-300 px-2 py-1 text-center">
                                          {location.tolerance ? 
                                            `+${(location.tolerance as any)?.plus || 0}/${(location.tolerance as any)?.minus || 0}` : 
                                            '-'
                                          }
                                        </td>
                                      ))}
                                    </tr>
                                    <tr className="bg-yellow-50">
                                      <td className="border border-gray-300 px-2 py-1 font-medium">頻度</td>
                                      {master.measurement_locations.map((location) => (
                                        <td key={location.id} className="border border-gray-300 px-2 py-1 text-center">{location.frequency || '-'}</td>
                                      ))}
                                    </tr>
                                    <tr className="bg-blue-50">
                                      <td className="border border-gray-300 px-2 py-1 font-medium">寸法範囲(mm)</td>
                                      {master.measurement_locations.map((location) => (
                                        <td key={location.id} className="border border-gray-300 px-2 py-1 text-center text-xs">
                                          {location.range ? 
                                            `${(location.range as any)?.min}～${(location.range as any)?.max}` : 
                                            '-'
                                          }
                                        </td>
                                      ))}
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <div className="text-sm text-gray-500">測定箇所が設定されていません</div>
                            )}
                          </div>

                          {/* 分解数・容器・部材材質 */}
                          <div className="mb-6">
                            <h4 className="font-medium text-sm text-orange-700 mb-3 flex items-center gap-1">
                              <FileText className="h-4 w-4" />
                              分解数・容器・部材材質
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                              <table className="w-full text-xs border-collapse border border-gray-300">
                                <thead>
                                  <tr className="bg-orange-50">
                                    <th className="border border-gray-300 px-2 py-1 text-left">部品名</th>
                                    <th className="border border-gray-300 px-2 py-1 text-left">材質</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr>
                                    <td className="border border-gray-300 px-2 py-1">シェル</td>
                                    <td className="border border-gray-300 px-2 py-1">{master.shell_standard_material || 'A5052TD-H32'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border border-gray-300 px-2 py-1">シェルフランジ</td>
                                    <td className="border border-gray-300 px-2 py-1">{master.shell_flange_standard_material || 'A5056BE-H112 or A5056TE-H112'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border border-gray-300 px-2 py-1">カバーリング</td>
                                    <td className="border border-gray-300 px-2 py-1">{master.cover_ring_standard_material || 'A5056BE-H112 or A5056TE-H112'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border border-gray-300 px-2 py-1">六角穴付ボルト</td>
                                    <td className="border border-gray-300 px-2 py-1">{master.hex_socket_bolt_standard_material || 'ステンレス A-70(SUS304)'}</td>
                                  </tr>
                                </tbody>
                              </table>
                              
                              {/* 図面番号一覧 */}
                              <div>
                                <h5 className="font-medium text-sm text-purple-700 mb-2">図面番号一覧</h5>
                                <table className="w-full text-xs border-collapse border border-gray-300">
                                  <tbody>
                                    <tr className="bg-purple-50">
                                      <td className="border border-gray-300 px-2 py-1 font-medium">寸法測定箇所指定図</td>
                                    </tr>
                                    <tr>
                                      <td className="border border-gray-300 px-2 py-1 text-center">{master.standard_dimension_drawing || 'LQZ-A06NC2010E-00 REV.C'}</td>
                                    </tr>
                                    <tr className="bg-purple-50">
                                      <td className="border border-gray-300 px-2 py-1 font-medium">組立・部品図番号</td>
                                    </tr>
                                    <tr>
                                      <td className="border border-gray-300 px-2 py-1 text-center">{master.standard_assembly_drawing || 'LQZ-A06NC2010B-00 REV.G'}</td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    </div>

                    {/* 検査項目区分 */}
                    <div className="mt-6">
                      <h4 className="font-medium text-sm text-gray-700 mb-3">検査項目区分</h4>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* 照合対象項目 */}
                        <div>
                          <h5 className="font-medium text-sm text-blue-700 mb-2 flex items-center gap-1">
                            <Target className="h-4 w-4" />
                            照合対象項目
                          </h5>
                          <div className="space-y-1">
                            <div className="p-2 bg-blue-50 rounded text-xs">
                              <span className="font-medium">① グレード:</span> {master.product_grade}
                            </div>
                            <div className="p-2 bg-blue-50 rounded text-xs">
                              <span className="font-medium">② 寸法測定箇所指定図:</span> {master.standard_dimension_drawing || '未設定'}
                            </div>
                            <div className="p-2 bg-blue-50 rounded text-xs">
                              <span className="font-medium">③ 組立・部品図番号:</span> {master.standard_assembly_drawing || '未設定'}
                            </div>
                            <div className="p-2 bg-blue-50 rounded text-xs">
                              <span className="font-medium">④ 容器寸法測定結果:</span> 公差範囲判定
                            </div>
                            <div className="p-2 bg-blue-50 rounded text-xs">
                              <span className="font-medium">⑤ 各種検査結果:</span> 合否判定
                            </div>
                          </div>
                        </div>

                        {/* 転記対象項目 */}
                        <div>
                          <h5 className="font-medium text-sm text-green-700 mb-2 flex items-center gap-1">
                            <Clipboard className="h-4 w-4" />
                            転記対象項目
                          </h5>
                          <div className="space-y-1">
                            <div className="p-2 bg-green-50 rounded text-xs">
                              <span className="font-medium">シリアルNo:</span> OCR転記
                            </div>
                            <div className="p-2 bg-green-50 rounded text-xs">
                              <span className="font-medium">ミルシート製造番号:</span> OCR転記
                            </div>
                            <div className="p-2 bg-green-50 rounded text-xs">
                              <span className="font-medium">材質:</span> {master.shell_standard_material || '未設定'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* 削除確認ダイアログ */}
      {deletingMaster && (
        <DeleteConfirmationDialog
          isOpen={deleteDialogOpen}
          onClose={handleDeleteCancel}
          onConfirm={handleDeleteConfirm}
          title="マスタデータの削除"
          description={`「${deletingMaster.product_grade}」を削除しますか？`}
          itemName={deletingMaster.product_grade}
          itemType="受入規格標準書"
          isLoading={deleteLoading}
          isInUse={deleteUsageInfo?.isInUse || false}
          usageInfo={deleteUsageInfo ? {
            count: deleteUsageInfo.count,
            sampleItems: deleteUsageInfo.sampleItems
          } : undefined}
          dangerLevel={deleteUsageInfo?.isInUse ? 'high' : 'medium'}
        />
      )}
    </div>
  );
}
