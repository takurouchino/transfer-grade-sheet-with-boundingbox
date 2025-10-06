"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
// 統一型定義をインポート
import { FIELD_MAPPINGS, INSPECTION_RESULT_MAPPING, type FileType } from '@/lib/types/ocr';
import { 
  ArrowLeft, 
  Save, 
  FileText, 
  Scan,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  Upload,
  Eye,
  Clock,
  Brain,
  Mail
} from 'lucide-react';
import { OCRTransferPanel } from './ocr-transfer-panel-fixed';
import { InspectionStatusSelect } from '@/components/ui/inspection-status-select';
import { DataFieldWithStatus } from '@/components/ui/data-field-with-status';
import { AcceptanceStandardAccordion } from './acceptance-standard-accordion';
import { DimensionDetailModal } from '../ocr/dimension-detail-modal';
import { FieldClassificationConfig, DEFAULT_FIELD_CLASSIFICATION } from '@/lib/types/field-classification';
import { AIJudgmentCard } from './ai-judgment-card';
import { EmailDraftModal } from './email-draft-modal';
import { Tab1BasicInfoTable } from './tab1-basic-info-table';
import { Tab2DimensionMeasurementInfoTable } from './tab2-dimension-measurement-info-table';
import { Tab3IntegratedResultsMatrixTable } from './tab3-integrated-results-matrix-table';
import { InspectionResultsDetailModal } from './inspection-results-detail-modal';

interface AcceptanceRecord {
  id: string;
  record_title: string;
  record_description: string | null;
  product_grade: string | null;
  product_name?: string | null;
  standard_grade?: string | null;
  inspected_grade?: string | null;
  receipt_date?: string | null;
  container_serial_no: string | null;
  quantity: number | null;
  dimension_drawing_no: string | null;
  assembly_drawing_no: string | null;
  inspection_date: string | null;
  inspector_name: string | null;
  status: string;
  ocr_status: string;
  approval_status: string;
  dimension_result_abnormal: boolean | null;
  ndt_result_abnormal: boolean | null;
  appearance_result_abnormal: boolean | null;
  color_tone_result_abnormal: boolean | null;
  inspection_report_file_id: string | null;
  mill_sheet_file_id: string | null;
  material_report_file_id: string | null;
  created_at: string;
  updated_at: string;
  // 追加フィールド
  shell_manufacturing_no?: string | null;
  shell_material_spec?: string | null;
  shell_material_consistency?: boolean | null;
  shell_flange_a_manufacturing_no?: string | null;
  shell_flange_a_material_spec?: string | null;
  shell_flange_a_material_consistency?: boolean | null;
  shell_flange_b_manufacturing_no?: string | null;
  shell_flange_b_material_spec?: string | null;
  shell_flange_b_material_consistency?: boolean | null;
  cover_ring_manufacturing_no?: string | null;
  cover_ring_material_spec?: string | null;
  cover_ring_material_consistency?: boolean | null;
  approved_by?: string | null;
  approved_at?: string | null;
  rejection_reason?: string | null;
  ocr_processed_at?: string | null;
  ai_judgment_result?: any;
  ai_judgment_timestamp?: string | null;
}

interface AcceptanceRecordDetailProps {
  record: AcceptanceRecord;
  onBack: () => void;
  onRecordUpdate: (updatedRecord: AcceptanceRecord) => void;
}

export function AcceptanceRecordDetail({ record: initialRecord, onBack, onRecordUpdate }: AcceptanceRecordDetailProps) {
  const [record, setRecord] = useState<AcceptanceRecord>(initialRecord);
  const [loading, setLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [activeTab, setActiveTab] = useState('basic-info');
  const [transferredFields, setTransferredFields] = useState<Set<string>>(new Set());
  const [comparisonResults, setComparisonResults] = useState<Record<string, 'match' | 'mismatch' | 'pending'>>({});
  const [cachedOCRData, setCachedOCRData] = useState<any>(null);
  const [showDimensionDetail, setShowDimensionDetail] = useState(false);
  const [showInspectionResultsDetail, setShowInspectionResultsDetail] = useState(false);
  const [fieldClassification, setFieldClassification] = useState<FieldClassificationConfig>(DEFAULT_FIELD_CLASSIFICATION);
  
  // AI判定関連の状態
  const [aiJudgment, setAiJudgment] = useState<any>(null);
  const [judging, setJudging] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  
  // 表形式表示用の新しい状態
  const [masterData, setMasterData] = useState<any>(null);
  const [measurementLocations, setMeasurementLocations] = useState<any[]>([]);
  const [appearanceItems, setAppearanceItems] = useState<any[]>([]);
  const [dimensionResults, setDimensionResults] = useState<any[]>([]);
  const [appearanceResults, setAppearanceResults] = useState<any[]>([]);
  const [partItems, setPartItems] = useState<any[]>([]);  // 動的部品情報
  const [partItemResults, setPartItemResults] = useState<any[]>([]);  // 部品情報OCR結果
  const [containerInspectionResults, setContainerInspectionResults] = useState<any[]>([]);  // 容器ごとの検査結果

  // 初期化時にAI判定結果を読み込み
  useEffect(() => {
    if (record.ai_judgment_result) {
      setAiJudgment(record.ai_judgment_result);
    }
  }, [record.ai_judgment_result]);

  // マスタデータと測定結果の取得
  useEffect(() => {
    const fetchTableData = async () => {
      try {
        const { supabase } = await import('@/lib/supabase/client');
        
        console.log('📋 データ取得開始 - record.id:', record.id);
        console.log('📋 record.product_grade:', record.product_grade);
        console.log('📋 record.ocr_status:', record.ocr_status);
        
        // マスタデータ取得（測定箇所、外観検査項目、部品情報を含む）
        if (record.product_grade) {
          const { data: master } = await supabase
            .from('acceptance_standards')
            .select(`
              *,
              measurement_locations(
                id, code, name, method, tolerance, range, frequency, display_order, is_active
              ),
              appearance_inspection_items(
                id, code, name, criteria, display_order, is_active
              ),
              part_items(
                id, category, display_name, field_key, data_type, reference_value, 
                source_document, action_type, display_order, is_active
              )
            `)
            .eq('product_grade', record.product_grade)
            .eq('is_active', true)
            .single() as { data: any; error: any };
          
          if (master) {
            setMasterData(master);
            setMeasurementLocations((master.measurement_locations || []).sort((a: any, b: any) => a.display_order - b.display_order));
            setAppearanceItems((master.appearance_inspection_items || []).sort((a: any, b: any) => a.display_order - b.display_order));
            // アクティブなpart_itemsのみをフィルタリングして設定
            const activePartItems = (master.part_items || [])
              .filter((item: any) => item.is_active)
              .sort((a: any, b: any) => a.display_order - b.display_order);
            setPartItems(activePartItems);
            console.log('✅ partItems設定:', activePartItems.length, '件', activePartItems);
          }
        }
        
        // 寸法測定結果を取得
        const { data: dimResults, error: dimError } = await supabase
          .from('dimension_measurement_results')
          .select('*')
          .eq('inspection_record_id', record.id);
        
        console.log('🔍 寸法測定結果の取得:', {
          record_id: record.id,
          dimResults,
          dimError,
          count: dimResults?.length || 0
        });
        
        if (dimResults) {
          setDimensionResults(dimResults);
          console.log('✅ dimensionResults ステートを更新:', dimResults.length, '件');
        } else {
          console.log('⚠️ 寸法測定結果が空です');
        }
        
        // 外観検査結果を取得
        const { data: appResults, error: appError } = await supabase
          .from('appearance_inspection_results')
          .select('*')
          .eq('inspection_record_id', record.id);
        
        console.log('🔍 外観検査結果の取得:', {
          record_id: record.id,
          appResults,
          appError,
          count: appResults?.length || 0
        });
        
        if (appResults) {
          setAppearanceResults(appResults);
          console.log('✅ appearanceResults ステートを更新:', appResults.length, '件');
        } else {
          console.log('⚠️ 外観検査結果が空です');
        }
        
        // 部品情報OCR結果を取得
        const { data: partResults, error: partError } = await supabase
          .from('part_item_results')
          .select('*')
          .eq('inspection_record_id', record.id);
        
        console.log('🔍 部品情報OCR結果の取得:', {
          record_id: record.id,
          partResults,
          partError,
          count: partResults?.length || 0
        });
        
        if (partResults) {
          setPartItemResults(partResults);
          console.log('✅ partItemResults ステートを更新:', partResults.length, '件');
        } else {
          console.log('⚠️ 部品情報OCR結果が空です');
        }
        
        // 容器ごとの検査結果を取得
        const { data: containerResults, error: containerError } = await supabase
          .from('container_inspection_results')
          .select('*')
          .eq('inspection_record_id', record.id);
        
        console.log('🔍 容器ごとの検査結果の取得:', {
          record_id: record.id,
          containerResults,
          containerError,
          count: containerResults?.length || 0
        });
        
        if (containerResults) {
          setContainerInspectionResults(containerResults);
          console.log('✅ containerInspectionResults ステートを更新:', containerResults.length, '件');
        } else {
          console.log('⚠️ 容器ごとの検査結果が空です');
        }
        
      } catch (error) {
        console.error('表データ取得エラー:', error);
      }
    };
    
    fetchTableData();
  }, [record.id, record.product_grade]);

  // 項目分類設定の取得
  useEffect(() => {
    const fetchFieldClassification = async () => {
      try {
        if (!record.product_grade) return;
        
        const data = null;
        const error = null;

        if (!error && data && (data as any).field_classification) {
          try {
            const rawClassification = (data as any).field_classification;
            const classification = typeof rawClassification === 'string' 
              ? JSON.parse(rawClassification)
              : rawClassification;
            
            setFieldClassification(classification as FieldClassificationConfig);
            console.log('項目分類設定を取得:', classification);
          } catch (parseError) {
            console.error('項目分類設定パースエラー:', parseError);
            setFieldClassification(DEFAULT_FIELD_CLASSIFICATION);
          }
        } else {
          console.log('項目分類設定が見つからないため、デフォルトを使用');
          setFieldClassification(DEFAULT_FIELD_CLASSIFICATION);
        }
      } catch (error) {
        console.error('項目分類設定取得エラー:', error);
      }
    };

    fetchFieldClassification();
  }, [record.product_grade]);

  // フィールド値の更新
  const handleFieldChange = (field: string, value: any) => {
    console.log(`📝 フィールド更新: ${field} = ${value} (type: ${typeof value})`);
    
    setRecord(prev => {
      const updated = {
        ...prev,
        [field]: value
      };
      
      if (['container_serial_no', 'quantity', 'ndt_result_abnormal', 'appearance_result_abnormal', 'color_tone_result_abnormal'].includes(field)) {
        console.log(`🎯 重要フィールド更新後の状態:`, {
          field,
          oldValue: (prev as any)[field],
          newValue: value,
          recordId: prev.id
        });
      }
      
      return updated;
    });
    setHasChanges(true);
  };

  // 部品名を正規化（比較用）
  const normalizePartName = (name: string | null): string => {
    if (!name) return '';
    return name
      .toUpperCase()
      .replace(/\s+/g, '')
      .replace(/[-_]/g, '')
      .replace(/FLANGE/gi, 'FLANGE')
      .replace(/FRANGE/gi, 'FLANGE')
      .replace(/シェル/gi, 'SHELL')
      .replace(/フランジ/gi, 'FLANGE')
      .replace(/カバーリング/gi, 'COVERRING')
      .replace(/リング/gi, 'RING');
  };
  
  // field_keyからプレフィックスを抽出
  const getFieldKeyPrefix = (fieldKey: string): string => {
    const parts = fieldKey.split('_');
    return parts.slice(0, -2).join('_');
  };

  // ミルシートのparts配列をpart_item_resultsに保存
  const handleMillSheetPartsTransfer = async (parts: Array<{part_name: string, manufacturing_no: string}>) => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      
      console.log('🔧 ミルシート部品情報をpart_item_resultsに保存開始');
      console.log('parts:', parts);
      console.log('partItems:', partItems);
      
      const savedResults = [];
      
      for (const ocrPart of parts) {
        // 部品名でマスタを検索（正規化して比較）
        const normalizedOcrPartName = normalizePartName(ocrPart.part_name);
        
        const masterPartName = partItems.find(
          (item: any) => item.display_name === '部品名' && 
                        normalizePartName(item.reference_value) === normalizedOcrPartName
        );
        
        if (!masterPartName) {
          console.warn(`マスタに部品名が見つかりません: ${ocrPart.part_name}`);
          continue;
        }
        
        // field_keyからprefixを抽出
        const prefix = getFieldKeyPrefix(masterPartName.field_key);
        
        // 同じprefixの部品番号を検索
        const masterPartNumber = partItems.find(
          (item: any) => item.display_name === '部品番号' && 
                        item.field_key === `${prefix}_part_number`
        );
        
        if (masterPartNumber && ocrPart.manufacturing_no) {
          // part_item_resultsに保存
          const { data, error } = await (supabase as any)
            .from('part_item_results')
            .upsert({
              inspection_record_id: record.id,
              part_item_id: masterPartNumber.id,
              ocr_value: ocrPart.manufacturing_no,
              ocr_confidence: 0.9,
              is_match: null,
              manually_corrected: false
            }, {
              onConflict: 'inspection_record_id,part_item_id'
            })
            .select();
          
          if (error) {
            console.error('part_item_results保存エラー:', error);
          } else {
            console.log(`✅ 保存成功: ${masterPartName.reference_value} → ${ocrPart.manufacturing_no}`);
            savedResults.push(data);
          }
        }
      }
      
      if (savedResults.length > 0) {
        toast.success(`部品情報を${savedResults.length}件保存しました`);
        // part_item_resultsを再取得
        const { data: partResults } = await supabase
          .from('part_item_results')
          .select('*')
          .eq('inspection_record_id', record.id);
        if (partResults) {
          setPartItemResults(partResults);
        }
      }
      
    } catch (error) {
      console.error('ミルシート部品情報転記エラー:', error);
      toast.error('部品情報の保存に失敗しました');
    }
  };

  // OCRデータ転記処理
  const handleOCRDataTransfer = async (extractedData: any) => {
    console.log('=== OCRデータ転記処理開始 ===');
    console.log('受信したOCRデータ:', extractedData);
    
    setCachedOCRData(extractedData);
    console.log('OCRデータをローカルキャッシュに保存');
    
    const fileType = extractedData.file_type as FileType || 'inspection_report';
    
    // ミルシートの場合：parts配列をpart_item_resultsに保存
    if (fileType === 'mill_sheet_list' && extractedData.parts && Array.isArray(extractedData.parts)) {
      console.log('🔧 ミルシートparts配列を処理:', extractedData.parts);
      await handleMillSheetPartsTransfer(extractedData.parts);
    }
    
    const fieldMappings = FIELD_MAPPINGS[fileType] || FIELD_MAPPINGS.inspection_report;

    let updatedFields: string[] = [];
    
    Object.entries(fieldMappings).forEach(([sourceKey, targetKey]) => {
      if (extractedData[sourceKey] !== null && extractedData[sourceKey] !== undefined) {
        let value = extractedData[sourceKey];
        
        if (sourceKey === 'container_numbers' && Array.isArray(value)) {
          value = value.join(', ');
        } else if (sourceKey === 'measurements' && Array.isArray(value)) {
          console.log('寸法測定データを検出:', value.length, '件');
          return;
        } else if (sourceKey === 'containers' && Array.isArray(value)) {
          console.log('容器ごとの検査データを検出:', value.length, '件');
          // 容器ごとのデータは別途処理
          return;
        } else if (sourceKey === 'measurement_details' && typeof value === 'object') {
          console.log('測定箇所の詳細情報を検出');
          // 測定箇所の詳細は別途処理
          return;
        } else if (targetKey.endsWith('_abnormal')) {
          // 判定ロジックを無効化: _abnormalフィールドには転記しない
          console.log(`判定フィールド ${targetKey} は自動設定しません（手動で設定してください）`);
          return;  // スキップ
        } else if (typeof value === 'number' && targetKey === 'quantity') {
          value = Math.max(0, Math.floor(value));
        }
        
        handleFieldChange(targetKey, value);
        updatedFields.push(targetKey);
        setTransferredFields(prev => new Set([...prev, targetKey]));
        
        console.log(`✅ 転記成功: ${sourceKey} -> ${targetKey} = ${value} (type: ${typeof value})`);
      }
    });
    
    // 容器ごとの検査結果を処理
    if (extractedData.containers && Array.isArray(extractedData.containers)) {
      console.log('容器ごとの検査結果を転記します');
      const containerResults = extractedData.containers.map((container: any) => ({
        container_no: container.container_no,
        ndt_result: container.ndt_result || extractedData.ndt_result,
        appearance_result: container.appearance_result || extractedData.appearance_result,
        color_tone_result: container.color_tone_result || extractedData.color_tone_result
      }));
      console.log('容器ごとの検査結果:', containerResults);
    }
    
    // 測定箇所の詳細情報を処理
    if (extractedData.measurement_details) {
      console.log('測定箇所の詳細情報:', extractedData.measurement_details);
    }
    
    handleFieldChange('ocr_status', 'completed');
    
    // シンプルな照合処理のみ実行（参照値とOCR結果の比較）
    performComparison(extractedData);  // ✓ 有効化（シンプルな照合）
    // performInspectionJudgment(extractedData);  // ✗ 無効化（複雑な判定ロジック）
    
    console.log('転記完了フィールド:', updatedFields);
    console.log('※ シンプルな照合のみ実行。複雑な判定ロジックは無効化されています。');
    
    // OCR処理完了後、寸法測定結果と外観検査結果を再取得
    setTimeout(async () => {
      try {
        const { supabase } = await import('@/lib/supabase/client');
        
        console.log('🔄 OCR処理完了後のデータ再取得開始...');
        
        // 寸法測定結果を再取得
        const { data: dimResults, error: dimError } = await supabase
          .from('dimension_measurement_results')
          .select('*')
          .eq('inspection_record_id', record.id);
        
        console.log('🔍 再取得した寸法測定結果:', {
          count: dimResults?.length || 0,
          data: dimResults,
          error: dimError
        });
        
        if (dimResults && dimResults.length > 0) {
          setDimensionResults(dimResults);
          console.log('✅ dimensionResults更新完了:', dimResults.length, '件');
        }
        
        // 外観検査結果を再取得
        const { data: appResults, error: appError } = await supabase
          .from('appearance_inspection_results')
          .select('*')
          .eq('inspection_record_id', record.id);
        
        console.log('🔍 再取得した外観検査結果:', {
          count: appResults?.length || 0,
          data: appResults,
          error: appError
        });
        
        if (appResults && appResults.length > 0) {
          setAppearanceResults(appResults);
          console.log('✅ appearanceResults更新完了:', appResults.length, '件');
        }
        
        toast.success('検査結果データを更新しました');
      } catch (error) {
        console.error('データ再取得エラー:', error);
      }
    }, 1000);  // 1秒後にデータを再取得（データベース保存完了を待つ）
    
    toast.success(`OCRデータを転記しました（${updatedFields.length}項目）。保存ボタンを押して確定してください。`);
  };

  // 照合処理（シンプルな比較のみ）
  const performComparison = async (extractedData: any) => {
    try {
      console.log('=== シンプル照合処理開始 ===');
      
      // マスタデータがない場合はスキップ
      if (!masterData) {
        console.log('マスタデータがないため照合をスキップ');
        return;
      }

      // シンプルな照合（文字列の一致/不一致のみ）
      const newComparisonResults: Record<string, 'match' | 'mismatch' | 'pending'> = {};
      
      // グレード
      if (extractedData.product_grade && masterData.product_grade) {
        newComparisonResults['product_grade'] = 
          extractedData.product_grade === masterData.product_grade ? 'match' : 'mismatch';
        console.log(`照合: グレード [${extractedData.product_grade}] vs [${masterData.product_grade}] = ${newComparisonResults['product_grade']}`);
      }
      
      // 寸法図面番号
      if (extractedData.dimension_drawing_no && masterData.standard_dimension_drawing) {
        newComparisonResults['dimension_drawing'] = 
          extractedData.dimension_drawing_no === masterData.standard_dimension_drawing ? 'match' : 'mismatch';
        console.log(`照合: 寸法図面 [${extractedData.dimension_drawing_no}] vs [${masterData.standard_dimension_drawing}] = ${newComparisonResults['dimension_drawing']}`);
      }
      
      // 組立図面番号
      if (extractedData.assembly_drawing_no && masterData.standard_assembly_drawing) {
        newComparisonResults['assembly_drawing'] = 
          extractedData.assembly_drawing_no === masterData.standard_assembly_drawing ? 'match' : 'mismatch';
        console.log(`照合: 組立図面 [${extractedData.assembly_drawing_no}] vs [${masterData.standard_assembly_drawing}] = ${newComparisonResults['assembly_drawing']}`);
      }

      setComparisonResults(newComparisonResults);
      console.log('シンプル照合処理完了:', newComparisonResults);

    } catch (error) {
      console.error('照合処理エラー:', error);
    }
  };

  // 検査結果の自動判定
  const performInspectionJudgment = async (extractedData: any) => {
    try {
      console.log('=== 検査結果自動判定開始 ===');
      
      await performDimensionInspectionJudgment(extractedData);
      performOtherInspectionJudgments(extractedData);
      
      console.log('検査結果自動判定完了');
      
    } catch (error) {
      console.error('検査結果自動判定エラー:', error);
    }
  };

  // 寸法検査の自動判定
  const performDimensionInspectionJudgment = async (extractedData: any) => {
    try {
      if (!extractedData.measurements || extractedData.measurements.length === 0) {
        console.log('寸法データが不足しているため、OCRから再取得を試行');
        
        const dimensionData = await fetchDimensionDataFromOCR();
        if (dimensionData && dimensionData.length > 0) {
          extractedData.measurements = dimensionData;
          console.log('OCRから寸法データを取得:', dimensionData);
        } else {
          console.log('寸法データが取得できないため寸法検査は未検査のまま');
          return;
        }
      }

      if (!record.product_grade) {
        console.log('グレード情報がないため寸法検査は未検査のまま');
        return;
      }

      console.log('受入規格標準書機能は一時的に無効化されているため寸法検査は未検査のまま');
      return;
    } catch (error) {
      console.error('寸法検査判定エラー:', error);
    }
  };

  // 保存処理
  const handleSave = async () => {
    try {
      setLoading(true);
      
      console.log('=== 保存処理開始 ===');
      console.log('保存対象レコード:', {
        id: record.id,
        product_grade: record.product_grade,
        container_serial_no: record.container_serial_no,
        quantity: record.quantity,
        inspector_name: record.inspector_name,
        dimension_result_abnormal: record.dimension_result_abnormal,
        ndt_result_abnormal: record.ndt_result_abnormal,
        appearance_result_abnormal: record.appearance_result_abnormal,
        color_tone_result_abnormal: record.color_tone_result_abnormal,
      });
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const response = await fetch(`/api/inspection-records/${record.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(record),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '保存に失敗しました');
      }

      const result = await response.json();
      setRecord(result.record);
      setHasChanges(false);
      onRecordUpdate(result.record);
      
      toast.success('検査記録が更新されました');

    } catch (error: any) {
      console.error('保存エラー:', error);
      toast.error(`保存中にエラーが発生しました: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 外観・非破壊・色調検査の自動判定
  const performOtherInspectionJudgments = (extractedData: any) => {
    try {
      if (extractedData.ndt_inspection_result) {
        const hasAbnormal = judgeInspectionResult(extractedData.ndt_inspection_result);
        handleFieldChange('ndt_result_abnormal', hasAbnormal);
        setTransferredFields(prev => new Set([...prev, 'ndt_result_abnormal']));
        console.log(`非破壊検査結果: ${hasAbnormal ? '異常' : '正常'} (${extractedData.ndt_inspection_result})`);
      }
      
      if (extractedData.appearance_inspection_result) {
        const hasAbnormal = judgeInspectionResult(extractedData.appearance_inspection_result);
        handleFieldChange('appearance_result_abnormal', hasAbnormal);
        setTransferredFields(prev => new Set([...prev, 'appearance_result_abnormal']));
        console.log(`外観検査結果: ${hasAbnormal ? '異常' : '正常'} (${extractedData.appearance_inspection_result})`);
      }
      
      if (extractedData.color_tone_inspection_result) {
        const hasAbnormal = judgeInspectionResult(extractedData.color_tone_inspection_result);
        handleFieldChange('color_tone_result_abnormal', hasAbnormal);
        setTransferredFields(prev => new Set([...prev, 'color_tone_result_abnormal']));
        console.log(`色調検査結果: ${hasAbnormal ? '異常' : '正常'} (${extractedData.color_tone_inspection_result})`);
      }
      
    } catch (error) {
      console.error('その他検査判定エラー:', error);
    }
  };

  // 検査結果文字列から異常判定を行う
  const judgeInspectionResult = (resultText: string): boolean => {
    if (!resultText || typeof resultText !== 'string') return false;
    
    const normalizedText = resultText.toLowerCase().trim();
    
    if (normalizedText.includes('有')) {
      return true;
    }
    
    if (normalizedText.includes('無') && !normalizedText.includes('有')) {
      return false;
    }
    
    const abnormalKeywords = ['異常', '不良', 'ng', '×', 'fail', 'error'];
    if (abnormalKeywords.some(keyword => normalizedText.includes(keyword))) {
      return true;
    }
    
    const normalKeywords = ['正常', '良好', 'ok', '○', 'pass', 'good'];
    if (normalKeywords.some(keyword => normalizedText.includes(keyword))) {
      return false;
    }
    
    console.log(`検査結果判定不能: "${resultText}"`);
    return false;
  };

  // OCRから寸法データを取得
  const fetchDimensionDataFromOCR = async (): Promise<any[] | null> => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.log('セッションがないため寸法データ取得をスキップ');
        return null;
      }

      const { data: files, error: filesError } = await supabase
        .from('uploaded_files')
        .select('*')
        .eq('related_record_id', record.id)
        .eq('file_type', 'inspection_report')
        .order('created_at', { ascending: false })
        .limit(1) as { data: any[] | null; error: any };

      if (filesError || !files || files.length === 0) {
        console.log('検査成績表ファイルが見つからない');
        return null;
      }

      const inspectionFile: any = files[0];
      console.log('検査成績表ファイル発見:', inspectionFile.filename);

      const ocrResponse = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          fileId: inspectionFile.id,
          fileType: 'inspection_report'
        }),
      });

      if (!ocrResponse.ok) {
        console.error('OCR処理失敗:', ocrResponse.status, ocrResponse.statusText);
        return null;
      }

      const ocrResult = await ocrResponse.json();
      console.log('OCR処理結果:', ocrResult);

      if (ocrResult.structured_data && ocrResult.structured_data.measurements) {
        console.log('寸法データ取得成功:', ocrResult.structured_data.measurements.length, '件');
        return ocrResult.structured_data.measurements;
      }
      
      if (ocrResult.results && ocrResult.results.length > 0) {
        const firstResult = ocrResult.results[0];
        if (firstResult.structured_data && firstResult.structured_data.measurements) {
          console.log('寸法データ取得成功（バッチ）:', firstResult.structured_data.measurements.length, '件');
          return firstResult.structured_data.measurements;
        }
      }

      console.log('寸法データが見つかりませんでした');
      return null;

    } catch (error) {
      console.error('寸法データ取得エラー:', error);
      return null;
    }
  };

  // フィールドのステータスを取得
  const getFieldStatus = (fieldName: string): 'pending' | 'completed' | 'failed' => {
    if (transferredFields.has(fieldName)) {
      if (comparisonResults[fieldName]) {
        return comparisonResults[fieldName] === 'match' ? 'completed' : 'failed';
      }
      return 'completed';
    }
    
    return 'pending';
  };

  // AI判定実行
  const handleAIJudgment = async () => {
    try {
      setJudging(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      console.log('セッション確認:', {
        hasSession: !!session,
        hasUser: !!session?.user,
        hasToken: !!session?.access_token,
        sessionError,
        userId: session?.user?.id,
        tokenLength: session?.access_token?.length
      });
      
      if (sessionError) {
        console.error('セッション取得エラー:', sessionError);
        throw new Error(`認証エラー: ${sessionError.message}`);
      }
      
      if (!session || !session.access_token) {
        throw new Error('認証トークンが必要です。再ログインしてください。');
      }

      const apiUrl = `/api/inspection-records/${record.id}/ai-judgment`;
      console.log('AI判定API呼び出し開始:', {
        url: apiUrl,
        fullUrl: `${window.location.origin}${apiUrl}`,
        recordId: record.id,
        hasToken: !!session.access_token,
        tokenPreview: session.access_token.substring(0, 20) + '...'
      });

      let response;
      try {
        response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
        });
        console.log('fetch成功:', response.status, response.statusText);
      } catch (fetchError) {
        console.error('fetch失敗:', fetchError);
        console.error('fetchエラー詳細:', {
          name: fetchError instanceof Error ? fetchError.name : 'Unknown',
          message: fetchError instanceof Error ? fetchError.message : 'Unknown error',
          stack: fetchError instanceof Error ? fetchError.stack : 'No stack trace'
        });
        const errorMessage = fetchError instanceof Error ? fetchError.message : 'Unknown error';
        throw new Error(`ネットワークエラー: ${errorMessage}`);
      }

      if (!response.ok) {
        let errorMessage = 'AI判定に失敗しました';
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (parseError) {
          const responseText = await response.text();
          console.error('レスポンスパースエラー:', parseError);
          console.error('レスポンス内容:', responseText);
          errorMessage = `サーバーエラー (${response.status}): ${responseText.substring(0, 200)}...`;
        }
        throw new Error(errorMessage);
      }

      let result;
      try {
        result = await response.json();
      } catch (parseError) {
        const responseText = await response.text();
        console.error('成功レスポンスのJSONパースエラー:', parseError);
        console.error('レスポンス内容:', responseText);
        throw new Error(`レスポンスの解析に失敗しました: ${responseText.substring(0, 200)}...`);
      }
      setAiJudgment(result.judgment);
      
      setRecord(prev => ({
        ...prev,
        ai_judgment_result: result.judgment,
        ai_judgment_timestamp: result.judgment.timestamp,
        overall_pass_fail: result.record.overall_pass_fail
      }));

      toast.success('AI判定が完了しました');

    } catch (error: any) {
      console.error('AI判定エラー:', error);
      toast.error(`AI判定中にエラーが発生しました: ${error.message}`);
    } finally {
      setJudging(false);
    }
  };

  // PDF出力処理
  const handleExportPDF = async () => {
    try {
      setExporting(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const response = await fetch(`/api/inspection-records/${record.id}/export-pdf`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        throw new Error('PDF生成に失敗しました');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inspection_record_${record.record_title || record.id}_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success('PDFファイルをダウンロードしました');

    } catch (error: any) {
      console.error('PDF出力エラー:', error);
      toast.error(`PDF出力中にエラーが発生しました: ${error.message}`);
    } finally {
      setExporting(false);
    }
  };

  // メール作成処理
  const handleCreateEmail = () => {
    setShowEmailModal(true);
  };

  // ステータス表示
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge className="bg-transparent text-gray-600 border border-gray-300">下書き</Badge>;
      case 'completed':
        return <Badge className="bg-green-600 text-white border border-green-600">完了</Badge>;
      case 'archived':
        return <Badge className="bg-gray-100 text-gray-600 border border-gray-300">アーカイブ</Badge>;
      default:
        return <Badge className="bg-transparent text-gray-600 border border-gray-300">未完了</Badge>;
    }
  };

  // 検査結果表示
  const getInspectionResultBadge = (abnormal: boolean | null) => {
    if (abnormal === null) {
      return (
        <Badge className="bg-transparent text-gray-600 border border-gray-300">
          <Clock className="h-3 w-3 mr-1" />
          未完了
        </Badge>
      );
    }
    return abnormal ? (
      <Badge className="bg-red-100 text-red-800 border border-red-200">
        <XCircle className="h-3 w-3 mr-1" />
        異常
      </Badge>
    ) : (
      <Badge className="bg-green-100 text-green-800 border border-green-200">
        <CheckCircle className="h-3 w-3 mr-1" />
        正常
      </Badge>
    );
  };

  // 検査結果の選択肢変更
  const handleInspectionStatusChange = (
    field: 'dimension_result_abnormal' | 'ndt_result_abnormal' | 'appearance_result_abnormal' | 'color_tone_result_abnormal',
    status: 'uninspected' | 'normal' | 'abnormal'
  ) => {
    let abnormalValue: boolean | null;
    switch (status) {
      case 'uninspected':
        abnormalValue = null;
        break;
      case 'normal':
        abnormalValue = false;
        break;
      case 'abnormal':
        abnormalValue = true;
        break;
    }
    
    handleFieldChange(field, abnormalValue);
  };

  // 異常フラグから表示用ステータスに変換
  const getDisplayStatus = (abnormal: boolean | null): 'uninspected' | 'normal' | 'abnormal' => {
    if (abnormal === null) return 'uninspected';
    return abnormal ? 'abnormal' : 'normal';
  };

  return (
    <div className="h-full flex flex-col">
      {/* ヘッダー */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-1" />
            戻る
          </Button>
          <div>
            <h1 className="text-xl font-bold">{record.record_title}</h1>
            <div className="flex items-center gap-2 mt-1">
              {getStatusBadge(record.status)}
              <span className="text-sm text-muted-foreground">
                更新: {new Date(record.updated_at).toLocaleString('ja-JP')}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <Badge variant="outline">未保存の変更あり</Badge>
          )}
          <Button
            onClick={handleSave}
            disabled={loading || !hasChanges}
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
          
          {/* AI審査ボタン */}
          <Button
            onClick={handleAIJudgment}
            disabled={judging}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {judging ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                AI審査中...
              </>
            ) : (
              <>
                <Brain className="h-4 w-4 mr-1" />
                AI審査
              </>
            )}
          </Button>
          
          {/* PDF出力ボタン - AI審査後に表示 */}
          {aiJudgment?.canExportPDF && (
            <Button
              onClick={handleExportPDF}
              disabled={exporting}
              variant="outline"
            >
              {exporting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  出力中...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4 mr-1" />
                  PDF出力
                </>
              )}
            </Button>
          )}
          
          {/* メール作成ボタン - PDF出力可能時に表示 */}
          {aiJudgment?.canExportPDF && (
            <Button
              onClick={handleCreateEmail}
              variant="outline"
            >
              <Mail className="h-4 w-4 mr-1" />
              メール作成
            </Button>
          )}
        </div>
      </div>

      {/* メインコンテンツ - 上下配置 */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* 上部: OCR転記機能 */}
        <div className="p-4 border-b" style={{ height: '50%', minHeight: '400px' }}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Scan className="h-5 w-5" />
                OCR転記機能
              </CardTitle>
              <CardDescription>
                検査成績表からのデータ抽出・転記
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[calc(100%-80px)] overflow-y-auto p-4">
              <OCRTransferPanel
                recordId={record.id}
                onDataTransfer={handleOCRDataTransfer}
              />
            </CardContent>
          </Card>
        </div>

        {/* 下部: 受入検査記録表（EXCELライクな表示） */}
        <div className="p-4 overflow-y-auto" style={{ height: '50%', minHeight: '400px' }}>
          {/* AI判定結果表示 */}
          {aiJudgment && (
            <AIJudgmentCard 
              judgment={aiJudgment} 
              onDismiss={() => setAiJudgment(null)}
            />
          )}
          
          {/* タブ構成で3つの表を切り替え */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5" />
                受入検査記録表（表形式）
              </CardTitle>
              <CardDescription>
                基本情報、寸法測定結果、外観検査結果
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="basic-info">基本情報</TabsTrigger>
                  <TabsTrigger value="inspection-results">検査結果</TabsTrigger>
                  <TabsTrigger value="dimension-info">寸法測定情報</TabsTrigger>
                </TabsList>

                {/* タブ1: 基本情報 */}
                <TabsContent value="basic-info" className="mt-4">
                  <Tab1BasicInfoTable
                    record={record}
                    masterData={masterData}
                    partItems={partItems}
                    partItemResults={partItemResults}
                    onFieldChange={handleFieldChange}
                    onFeedbackClick={(fieldKey) => {
                      console.log('FB開く:', fieldKey);
                      toast.info('フィードバック機能は準備中です');
                    }}
                    onNavigateToInspectionResults={() => setActiveTab('inspection-results')}
                  />
                </TabsContent>

                {/* タブ2: 検査結果統合マトリックス */}
                <TabsContent value="inspection-results" className="mt-4">
                  {measurementLocations.length > 0 ? (
                    <Tab3IntegratedResultsMatrixTable
                      measurementLocations={measurementLocations}
                      dimensionResults={dimensionResults}
                      record={record}
                      containerInspectionResults={containerInspectionResults}
                    />
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      マスタデータに測定箇所が設定されていません
                    </div>
                  )}
                </TabsContent>

                {/* タブ3: 寸法測定情報 */}
                <TabsContent value="dimension-info" className="mt-4">
                  {measurementLocations.length > 0 ? (
                    <Tab2DimensionMeasurementInfoTable
                      measurementLocations={measurementLocations}
                      masterData={masterData}
                    />
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      マスタデータに測定箇所が設定されていません
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* 受入規格標準書詳細（参照用） */}
          {record.product_grade && masterData && (
            <div className="mt-4">
            <AcceptanceStandardAccordion 
              productGrade={record.product_grade}
                className=""
            />
            </div>
          )}
        </div>
      </div>
      
      {/* 寸法データ詳細モーダル */}
      <DimensionDetailModal
        isOpen={showDimensionDetail}
        onClose={() => setShowDimensionDetail(false)}
        measurements={cachedOCRData?.measurements || []}
        fileName="OCR抽出データ"
      />

      {/* 検査結果詳細モーダル（外観・非破壊・色調） */}
      <InspectionResultsDetailModal
        isOpen={showInspectionResultsDetail}
        onClose={() => setShowInspectionResultsDetail(false)}
        appearanceResults={appearanceResults}
        appearanceItems={appearanceItems}
        record={record as any}
      />

      {/* メールドラフト作成モーダル */}
      <EmailDraftModal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        recordId={record.id}
        recordInfo={{
          record_no: record.record_title || record.id,
          product_name: record.product_name || '未設定',
          judgment_status: aiJudgment?.status || 'incomplete'
        }}
      />
    </div>
  );
}