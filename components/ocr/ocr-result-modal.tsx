"use client";

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  X, 
  Image as ImageIcon, 
  FileText, 
  Edit3,
  Save,
  ArrowRight,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Ruler,
  Eye
} from 'lucide-react';
import { DimensionDetailModal } from './dimension-detail-modal';
import { InspectionResultsSimpleModal } from './inspection-results-simple-modal';
import { BoundingBoxOverlay, BoundingBoxLegend } from './bounding-box-overlay';
import { BoundingBoxModal } from './bounding-box-modal';
import { FileType, FILE_TYPE_LABELS, FieldBoundingBox } from '@/lib/types/ocr';

interface OCRResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: {
    id: string;
    filename: string;
    storage_path?: string;
  };
  ocrResult: {
    extractedText: string;
    structuredData: any;
    confidence: number;
    processingStatus: string;
    file_type?: FileType;
    bounding_boxes?: FieldBoundingBox[]; // バウンディングボックス情報
  };
  onTransferData: (editedData: any) => void;
}

interface StructuredInspectionData {
  // システム管理
  id?: string;
  created_at?: string;
  
  // 基本情報（検査成績表）
  product_grade: string;
  file_name: string;
  container_serial_no_text: string;
  declared_quantity: number | null;
  
  // 図面情報（検査成績表）
  dimension_drawing_no: string;
  assembly_drawing_no: string;
  
  // 寸法測定結果（検査成績表）
  measurements: Array<{
    container_no: string;
    A?: number;
    B?: number;
    C?: number;
    D?: number;
    E?: number;
    F?: number;
    G?: number;
    H?: number;
    I?: number;
    J?: number;
  }>;
  
  // V2形式：全容器データ（外観検査含む）
  containers?: Array<{
    container_no: string;
    measurements: {
      [key: string]: number | null;
    };
    appearance?: {
      [key: string]: string;
    };
  }>;
  
  // 検査結果（検査成績表）
  ndt_inspection_result: string;
  appearance_inspection_result: string;
  color_tone_inspection_result: string;
  
  // ミルシート一覧項目（新形式）
  parts?: Array<{
    part_name: string;
    manufacturing_no: string;
  }>;
  
  // 材料検査成績表項目
  work_number?: string;
  material_specification?: string;
  
  // 検査日
  inspection_date?: string;
}

export function OCRResultModal({ isOpen, onClose, file, ocrResult, onTransferData }: OCRResultModalProps) {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [editedData, setEditedData] = useState<StructuredInspectionData | null>(null);
  const [loading, setLoading] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [showDimensionDetail, setShowDimensionDetail] = useState(false);
  const [showInspectionResultsModal, setShowInspectionResultsModal] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [showLabels, setShowLabels] = useState(true); // ラベル表示（デフォルト: true）

  // モーダル開閉時のデバッグログ
  useEffect(() => {
    if (isOpen) {
      console.log('=== OCRResultModal 開きました ===');
      console.log('file:', file);
      console.log('ocrResult:', ocrResult);
      console.log('bounding_boxes:', ocrResult.bounding_boxes);
      console.log('bounding_boxes 数:', ocrResult.bounding_boxes?.length || 0);
    }
  }, [isOpen, file, ocrResult]);

  // 画像URLの取得
  const loadImageUrl = async () => {
    try {
      if (!file.storage_path) return;
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data } = await supabase.storage
        .from('documents')
        .createSignedUrl(file.storage_path, 3600);

      if (data?.signedUrl) {
        setImageUrl(data.signedUrl);
      }
    } catch (error) {
      console.error('画像URL取得エラー:', error);
    }
  };

  // 文書全体から作業番号候補を抽出する関数
  const extractWorkNumberCandidates = (text: string): string[] => {
    console.log('=== 作業番号候補抽出開始 ===');
    console.log('入力テキスト:', text);
    
    const candidates: string[] = [];
    
    // パターン1: 6桁の数字（例: 680173）
    const sixDigitPattern = /\b\d{6}\b/g;
    let match;
    while ((match = sixDigitPattern.exec(text)) !== null) {
      const number = match[0];
      const numValue = parseInt(number);
      // 作業番号らしい範囲をフィルタリング（250000-999999）
      if (numValue >= 250000 && numValue <= 999999) {
        candidates.push(number);
        console.log('6桁数字候補を発見:', number);
      }
    }
    
    // パターン2: ハイフンを含む番号（例: 063-19234, 004-38435）
    const hyphenPattern = /\b\d{3}-\d{5}\b/g;
    while ((match = hyphenPattern.exec(text)) !== null) {
      candidates.push(match[0]);
      console.log('ハイフン番号候補を発見:', match[0]);
    }
    
    // パターン3: 英数字の組み合わせ（例: LOT-001234, W-2024-001）
    const alphanumericPattern = /\b[A-Z]{2,4}-\d{4,6}\b/g;
    while ((match = alphanumericPattern.exec(text)) !== null) {
      candidates.push(match[0]);
      console.log('英数字組み合わせ候補を発見:', match[0]);
    }
    
    // パターン4: 作業番号関連のラベル付近の数値
    const workNumberLabels = ['作業番号', '製造番号', 'Work No', 'Manufacturing No', 'ロット番号', 'Lot No', '管理番号', 'Order No', '受注番号', '制作No', 'ODER No'];
    for (const label of workNumberLabels) {
      const labelPattern = new RegExp(`${label}[\\s:：]*([\\d\\w-]+)`, 'gi');
      const labelMatch = labelPattern.exec(text);
      if (labelMatch && labelMatch[1]) {
        const value = labelMatch[1].trim();
        if (value && !candidates.includes(value)) {
          candidates.push(value);
          console.log(`ラベル「${label}」付近の候補を発見:`, value);
        }
      }
    }
    
    console.log('抽出された作業番号候補:', candidates);
    return candidates;
  };

  // 文字列から容器番号を抽出する関数
  const extractContainerNumbersFromString = (text: string): string[] => {
    console.log('=== 文字列から容器番号抽出 ===');
    console.log('入力文字列:', text);
    
    const numbers: string[] = [];
    
    // 連続する6桁数字を抽出
    const sixDigitPattern = /\d{6}/g;
    let match;
    while ((match = sixDigitPattern.exec(text)) !== null) {
      const number = match[0];
      const numValue = parseInt(number);
      // 容器番号らしい範囲をフィルタリング
      if (numValue >= 250000 && numValue <= 260000) {
        numbers.push(number);
        console.log('容器番号候補を発見:', number);
      }
    }
    
    console.log('抽出された容器番号:', numbers);
    return numbers;
  };

  // 容器番号の範囲フォーマット関数（最小値～最大値）
  const formatContainerRange = (containerNumbers: string[]): string => {
    console.log('=== 容器番号範囲フォーマット ===');
    console.log('入力配列:', containerNumbers);
    
    if (!containerNumbers || containerNumbers.length === 0) {
      console.log('空配列のため空文字を返す');
      return '';
    }
    
    // 数値として解釈できる容器番号のみをフィルタリング
    const numericContainers = containerNumbers
      .map(num => parseInt(num))
      .filter(num => !isNaN(num) && num > 0)
      .sort((a, b) => a - b);
      
    console.log('数値変換後:', numericContainers);
    
    if (numericContainers.length === 0) {
      const result = containerNumbers.join(', ');
      console.log('数値変換失敗、文字列結合:', result);
      return result;
    }
    
    if (numericContainers.length === 1) {
      const result = numericContainers[0].toString();
      console.log('単一番号:', result);
      return result;
    }
    
    // 配列から最小値と最大値を取得
    const minNumber = Math.min(...numericContainers);
    const maxNumber = Math.max(...numericContainers);
    const result = `${minNumber}～${maxNumber}`;
    
    console.log(`範囲フォーマット: 最小値=${minNumber}, 最大値=${maxNumber}, 結果=${result}`);
    return result;
  };

  // 容器番号から本数を計算する関数（最小値～最大値ベース）
  const calculateQuantityFromContainers = (containerNumbers: string[]): number => {
    console.log('=== 本数計算関数 ===');
    console.log('入力配列:', containerNumbers);
    
    if (!containerNumbers || containerNumbers.length === 0) {
      console.log('空配列のため0を返す');
      return 0;
    }
    
    // 数値として解釈できる容器番号のみをフィルタリング
    const numericContainers = containerNumbers
      .map(num => parseInt(num))
      .filter(num => !isNaN(num) && num > 0)
      .sort((a, b) => a - b);
      
    console.log('数値変換後:', numericContainers);
    
    if (numericContainers.length === 0) {
      const result = containerNumbers.length;
      console.log('数値変換失敗、配列長を返す:', result);
      return result;
    }
    
    if (numericContainers.length === 1) {
      console.log('単一番号のため1を返す');
      return 1;
    }
    
    // 最小値と最大値から本数を計算
    const minNumber = Math.min(...numericContainers);
    const maxNumber = Math.max(...numericContainers);
    const result = maxNumber - minNumber + 1;
    
    console.log(`本数計算: 最大値(${maxNumber}) - 最小値(${minNumber}) + 1 = ${result}`);
    return result;
  };

  // OCR結果を構造化データに変換
  const convertToStructuredData = (rawData: any): StructuredInspectionData => {
    console.log('=== convertToStructuredData 開始 ===');
    console.log('入力rawData:', rawData);
    console.log('rawDataの型:', typeof rawData);
    console.log('rawDataのキー:', Object.keys(rawData || {}));
    
    // rawDataが存在しない場合のデフォルト値を設定
    const safeRawData = rawData || {};
    
    console.log('safeRawData:', safeRawData);
    console.log('safeRawData.grade:', safeRawData.grade);
    console.log('safeRawData.product_grade:', safeRawData.product_grade);
    console.log('safeRawData.containers:', safeRawData.containers);
    console.log('safeRawData.measurements:', safeRawData.measurements);
    console.log('safeRawData.quantity:', safeRawData.quantity);
    console.log('safeRawData.dimension_drawing:', safeRawData.dimension_drawing);
    console.log('safeRawData.assembly_drawing:', safeRawData.assembly_drawing);
    
    // 材料検査成績表のデバッグログ
    console.log('=== 材料検査成績表フィールド確認 ===');
    console.log('work_number:', safeRawData.work_number);
    console.log('manufacturing_no:', safeRawData.manufacturing_no);
    console.log('work_no:', safeRawData.work_no);
    console.log('product_grade:', safeRawData.product_grade);
    console.log('material_specification:', safeRawData.material_specification);
    console.log('product_spec:', safeRawData.product_spec);
    console.log('specification:', safeRawData.specification);
    
    // 材料検査成績表の特別処理：検査成績表のデータから材料検査用データを抽出
    let extractedWorkNumber = '';
    let extractedMaterialSpec = '';
    
    // 作業番号の抽出（複数のフィールドから試行）
    // 材料規格（product_grade）は作業番号ではないため除外
    if (safeRawData.work_number) {
      extractedWorkNumber = safeRawData.work_number;
    } else if (safeRawData.manufacturing_no) {
      extractedWorkNumber = safeRawData.manufacturing_no;
    } else if (safeRawData.work_no) {
      extractedWorkNumber = safeRawData.work_no;
    } else {
      // フォールバック: 文書全体から作業番号候補を検索
      const workNumberCandidates = extractWorkNumberCandidates(ocrResult.extractedText);
      if (workNumberCandidates.length > 0) {
        extractedWorkNumber = workNumberCandidates[0];
        console.log('フォールバック処理で作業番号候補を発見:', workNumberCandidates);
      }
    }
    // product_gradeは材料規格のため作業番号として使用しない
    
    // 材質規格の抽出（複数のフィールドから試行）
    if (safeRawData.material_specification) {
      extractedMaterialSpec = safeRawData.material_specification;
    } else if (safeRawData.product_spec) {
      extractedMaterialSpec = safeRawData.product_spec;
    } else if (safeRawData.specification) {
      extractedMaterialSpec = safeRawData.specification;
    } else if (safeRawData.product_grade) {
      // 検査成績表のproduct_gradeから材質規格を抽出（例: A5056TE-H112）
      extractedMaterialSpec = safeRawData.product_grade;
    }
    
    console.log('=== 材料検査成績表抽出結果詳細 ===');
    console.log('入力データ:', safeRawData);
    console.log('作業番号抽出試行:', {
      work_number: safeRawData.work_number,
      manufacturing_no: safeRawData.manufacturing_no,
      work_no: safeRawData.work_no,
      product_grade: safeRawData.product_grade
    });
    console.log('材質規格抽出試行:', {
      material_specification: safeRawData.material_specification,
      product_spec: safeRawData.product_spec,
      specification: safeRawData.specification,
      product_grade: safeRawData.product_grade
    });
    console.log('最終抽出結果:', {
      extractedWorkNumber,
      extractedMaterialSpec
    });
    
    return {
      // 基本情報
      product_grade: safeRawData.grade || safeRawData.product_grade || '',
      file_name: file.filename,
      container_serial_no_text: (() => {
        console.log('=== 容器番号テキスト生成（範囲優先） ===');
        console.log('safeRawData.container_no_start:', safeRawData.container_no_start);
        console.log('safeRawData.container_no_end:', safeRawData.container_no_end);
        console.log('safeRawData.container_numbers:', safeRawData.container_numbers);
        console.log('safeRawData.container_serial_no_text:', safeRawData.container_serial_no_text);
        
        // 優先順位1: V2形式（container_no_start, container_no_end）
        if (safeRawData.container_no_start && safeRawData.container_no_end) {
          const result = safeRawData.container_no_start === safeRawData.container_no_end
            ? safeRawData.container_no_start
            : `${safeRawData.container_no_start}～${safeRawData.container_no_end}`;
          console.log('V2形式の開始・終了から生成:', result);
          return result;
        }
        
        // 優先順位2: container_numbers配列がある場合は常に範囲フォーマットを使用
        if (Array.isArray(safeRawData.container_numbers) && safeRawData.container_numbers.length > 0) {
          const formatted = formatContainerRange(safeRawData.container_numbers);
          console.log('container_numbers配列から範囲生成:', formatted);
          return formatted;
        }
        
        // 優先順位3: 既存のテキストから数値を抽出して範囲フォーマット
        if (safeRawData.container_serial_no_text && typeof safeRawData.container_serial_no_text === 'string') {
          const extractedNumbers = extractContainerNumbersFromString(safeRawData.container_serial_no_text);
          if (extractedNumbers.length > 1) {
            const formatted = formatContainerRange(extractedNumbers);
            console.log('既存テキストから数値抽出して範囲生成:', formatted);
            return formatted;
          } else if (extractedNumbers.length === 1) {
            console.log('単一番号のためそのまま使用:', extractedNumbers[0]);
            return extractedNumbers[0];
          }
          // 数値抽出できない場合は元のテキストを使用
          console.log('数値抽出失敗、元テキスト使用:', safeRawData.container_serial_no_text);
          return safeRawData.container_serial_no_text;
        }
        
        // 優先順位4: 単一の容器番号フィールド
        if (safeRawData.container_serial_no) {
          console.log('container_serial_no使用:', safeRawData.container_serial_no);
          return safeRawData.container_serial_no;
        }
        
        if (safeRawData.container_number) {
          console.log('container_number使用:', safeRawData.container_number);
          return safeRawData.container_number;
        }
        
        console.log('容器番号テキスト生成失敗: 空文字');
        return '';
      })(),
      declared_quantity: (() => {
        console.log('=== 本数計算ロジック（V2対応） ===');
        console.log('safeRawData.quantity:', safeRawData.quantity);
        console.log('safeRawData.declared_quantity:', safeRawData.declared_quantity);
        console.log('safeRawData.container_no_start:', safeRawData.container_no_start);
        console.log('safeRawData.container_no_end:', safeRawData.container_no_end);
        console.log('safeRawData.container_numbers:', safeRawData.container_numbers);
        
        // 優先順位1: V2形式のquantity
        if (safeRawData.quantity) {
          const qty = typeof safeRawData.quantity === 'number' 
            ? safeRawData.quantity 
            : parseInt(safeRawData.quantity.toString());
          console.log('V2形式quantity使用:', qty);
          return qty;
        }
        
        // 優先順位2: 旧形式のdeclared_quantity
        if (safeRawData.declared_quantity) {
          console.log('旧形式declared_quantity使用:', safeRawData.declared_quantity);
          return safeRawData.declared_quantity;
        }
        
        // 優先順位3: V2形式の開始・終了番号から計算
        if (safeRawData.container_no_start && safeRawData.container_no_end) {
          const start = parseInt(safeRawData.container_no_start);
          const end = parseInt(safeRawData.container_no_end);
          if (!isNaN(start) && !isNaN(end)) {
            const calculated = end - start + 1;
            console.log('V2形式の開始・終了から計算:', calculated);
            return calculated;
          }
        }
        
        // 優先順位4: container_numbers配列から計算
        if (Array.isArray(safeRawData.container_numbers) && safeRawData.container_numbers.length > 0) {
          const calculatedQty = calculateQuantityFromContainers(safeRawData.container_numbers);
          console.log('容器番号配列から計算:', calculatedQty);
          return calculatedQty;
        }
        
        console.log('本数計算失敗: null');
        return null;
      })(),
      
      // 図面情報（V2 API対応）
      dimension_drawing_no: safeRawData.dimension_drawing || 
                           safeRawData.dimension_drawing_no || 
                           safeRawData.drawing_no || '',
      assembly_drawing_no: safeRawData.assembly_drawing || 
                          safeRawData.assembly_drawing_no || 
                          safeRawData.assembly_part_drawing_no || '',
      
      // 寸法測定結果（V2 API対応）
      measurements: (() => {
        // V2形式: containers配列から変換
        if (safeRawData.containers && Array.isArray(safeRawData.containers)) {
          console.log('V2形式のcontainers配列を検出:', safeRawData.containers.length);
          return safeRawData.containers.map((container: any) => ({
            container_no: container.container_no,
            ...container.measurements
          }));
        }
        // 旧形式: measurements配列をそのまま使用
        return safeRawData.measurements || [];
      })(),
      
      // V2形式：全容器データを保持（外観検査含む）
      containers: safeRawData.containers || undefined,
      
      // 検査結果
      ndt_inspection_result: safeRawData.ndt_inspection_result || 
                            safeRawData.nondestructive_inspection || 
                            safeRawData.ndt_result || '',
      appearance_inspection_result: safeRawData.appearance_inspection_result || 
                                   safeRawData.appearance || 
                                   safeRawData.appearance_result || '',
      color_tone_inspection_result: safeRawData.color_tone_inspection_result || 
                                   safeRawData.color_tone || 
                                   safeRawData.color_tone_result || '',
      
      // ミルシート項目（新形式：parts配列）
      parts: safeRawData.parts || undefined,
      
      // 材料検査項目（抽出ロジックで処理された値を使用）
      work_number: extractedWorkNumber,
      material_specification: extractedMaterialSpec,
      
      // 検査日
      inspection_date: safeRawData.inspection_date || safeRawData.test_date || safeRawData.date || '',
    };
  };

  // モーダル開閉時の初期化
  useEffect(() => {
    if (isOpen && ocrResult) {
      loadImageUrl();
      const structuredData = convertToStructuredData(ocrResult.structuredData || {});
      console.log('🔍 OCRモーダル初期化:', {
        hasContainers: !!(structuredData as any).containers,
        containersLength: (structuredData as any).containers?.length || 0,
        structuredData
      });
      setEditedData(structuredData);
    }
  }, [isOpen, ocrResult, file]);

  // フィールド値の更新
  const handleFieldChange = (field: keyof StructuredInspectionData, value: any) => {
    if (!editedData) return;
    
    setEditedData(prev => ({
      ...prev!,
      [field]: value
    }));
  };

  // 測定データの更新
  const handleMeasurementChange = (index: number, field: string, value: any) => {
    if (!editedData) return;
    
    const newMeasurements = [...editedData.measurements];
    if (!newMeasurements[index]) {
      newMeasurements[index] = { container_no: '' };
    }
    
    if (field === 'container_no') {
      newMeasurements[index].container_no = value;
    } else {
      // 型安全な方法で寸法値を設定
      const dimensionFields = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
      if (dimensionFields.includes(field)) {
        (newMeasurements[index] as any)[field] = value ? parseFloat(value) : undefined;
      }
    }
    
    setEditedData(prev => ({
      ...prev!,
      measurements: newMeasurements
    }));
  };

  // 測定データ行の追加
  const addMeasurementRow = () => {
    if (!editedData) return;
    
    setEditedData(prev => ({
      ...prev!,
      measurements: [...prev!.measurements, { container_no: '' }]
    }));
  };

  // 検査結果の判定ロジック（正常・異常で判定）
  const normalizeInspectionResult = (result: string): { text: string; status: 'normal' | 'abnormal' | 'unknown' } => {
    if (!result || typeof result !== 'string') {
      return { text: '正常', status: 'normal' };
    }
    
    const normalizedText = result.toLowerCase().trim();
    
    // 「有無」ラベルは除外
    if (normalizedText === '有無' || normalizedText === '有・無') {
      return { text: '正常', status: 'normal' };
    }
    
    // 異常を示すキーワード
    if (['有', '異常', '不良', 'ng', '×', 'fail', 'bad', '欠陥'].some(keyword => normalizedText.includes(keyword))) {
      return { text: '異常', status: 'abnormal' };
    }
    
    // 正常を示すキーワード
    if (['無', '正常', '良好', 'ok', '○', 'pass', 'good', 'なし', ''].some(keyword => normalizedText.includes(keyword))) {
      return { text: '正常', status: 'normal' };
    }
    
    // デフォルトは正常（全て無であれば無と判定）
    return { text: '正常', status: 'normal' };
  };

  // 検査結果バッジの生成
  const getInspectionResultBadge = (result: string) => {
    const normalized = normalizeInspectionResult(result);
    
    switch (normalized.status) {
      case 'normal':
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <CheckCircle className="h-3 w-3 mr-1" />
            {normalized.text}
          </Badge>
        );
      case 'abnormal':
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">
            <AlertTriangle className="h-3 w-3 mr-1" />
            {normalized.text}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            {normalized.text}
          </Badge>
        );
    }
  };

  // 照合・転記処理
  const handleTransferData = async () => {
    if (!editedData) return;
    
    try {
      setTransferring(true);
      
      // ファイルタイプ別のデータ抽出
      const extractTransferData = () => {
        const fileType = ocrResult.file_type || 'inspection_report';
        
        switch (fileType) {
          case 'mill_sheet_list':
            return {
              parts: (editedData as any).parts || [],
              product_grade: editedData.product_grade,
              file_type: 'mill_sheet_list'
            };
            
          case 'material_inspection_report':
            return {
              work_number: editedData.work_number,
              material_specification: editedData.material_specification,
              file_type: 'material_inspection_report'
            };
            
          default: // 'inspection_report'
            // 容器番号の開始・終了を計算
            const containerText = editedData.container_serial_no_text || '';
            const containerMatch = containerText.match(/(\d+)～(\d+)|(\d+)-(\d+)/);
            const container_no_start = containerMatch ? (containerMatch[1] || containerMatch[3]) : containerText;
            const container_no_end = containerMatch ? (containerMatch[2] || containerMatch[4]) : containerText;
            
            return {
              product_grade: editedData.product_grade,
              // V2形式のフィールド
              dimension_drawing: editedData.dimension_drawing_no,
              assembly_drawing: editedData.assembly_drawing_no,
              container_no_start: container_no_start,
              container_no_end: container_no_end,
              quantity: editedData.declared_quantity,
              // 旧形式のフィールド（後方互換性）
              dimension_drawing_no: editedData.dimension_drawing_no,
              assembly_drawing_no: editedData.assembly_drawing_no,
              container_serial_no_text: editedData.container_serial_no_text,
              declared_quantity: editedData.declared_quantity,
              measurements: editedData.measurements,
              ndt_inspection_result: editedData.ndt_inspection_result,
              appearance_inspection_result: editedData.appearance_inspection_result,
              color_tone_inspection_result: editedData.color_tone_inspection_result,
              // V2形式の検査結果も追加
              ndt_result: editedData.ndt_inspection_result,
              appearance_result: editedData.appearance_inspection_result,
              color_tone_result: editedData.color_tone_inspection_result,
              inspection_date: editedData.inspection_date,
              file_type: 'inspection_report'
            };
        }
      };
      
      const finalTransferData = extractTransferData();
      
      await onTransferData(finalTransferData);
      
      toast.success('データの照合・転記が完了しました');
      onClose();
    } catch (error) {
      console.error('転記エラー:', error);
      toast.error('転記処理中にエラーが発生しました');
    } finally {
      setTransferring(false);
    }
  };

  if (!editedData) {
    return null;
  }

  return (
    <>
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="h-[95vh] flex flex-col" style={{ width: '1500px', maxWidth: '95vw' }}>
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl">OCR結果確認・編集</DialogTitle>
              <DialogDescription>
                {file.filename} - 信頼度: {Math.round(ocrResult.confidence * 100)}%
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge 
                className={
                  ocrResult.confidence > 0.8 ? "bg-green-100 text-green-800" :
                  ocrResult.confidence > 0.5 ? "bg-yellow-100 text-yellow-800" :
                  "bg-red-100 text-red-800"
                }
              >
                信頼度 {Math.round(ocrResult.confidence * 100)}%
              </Badge>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 flex overflow-hidden">
          {/* 左側: 原本画像 */}
          <div className="w-1/2 p-4 border-r overflow-y-auto">
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  原本
                  {ocrResult.bounding_boxes && ocrResult.bounding_boxes.length > 0 && (
                    <>
                      <Badge variant="outline" className="ml-2 bg-blue-50">
                        <Eye className="h-3 w-3 mr-1" />
                        {ocrResult.bounding_boxes.length}個のバウンディングボックス
                      </Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowLabels(!showLabels)}
                        className="ml-2"
                        title="フィールドラベルの表示/非表示を切り替え"
                      >
                        {showLabels ? '🏷️ ラベルON' : '🏷️ ラベル'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDebugMode(!debugMode)}
                        className="ml-2"
                        title="デバッグモード: ボックスに番号を表示してコンソールにログ出力"
                      >
                        {debugMode ? '🔍 デバッグON' : '🔍 デバッグ'}
                      </Button>
                    </>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1">
                {imageUrl ? (
                  <div className="space-y-3">
                    {/* デバッグモードの説明 */}
                    {debugMode && ocrResult.bounding_boxes && ocrResult.bounding_boxes.length > 0 && (
                      <div className="bg-yellow-50 border border-yellow-200 rounded p-2 text-xs">
                        <div className="font-semibold text-yellow-800 mb-1">🔍 デバッグモード有効</div>
                        <div className="text-yellow-700">
                          • バウンディングボックスに番号を表示<br/>
                          • ブラウザのコンソール（F12）で座標値を確認できます<br/>
                          • 番号とコンソールログのインデックスが対応しています
                        </div>
                      </div>
                    )}
                    
                    {/* バウンディングボックス凡例 */}
                    {ocrResult.bounding_boxes && ocrResult.bounding_boxes.length > 0 && !debugMode && (
                      <BoundingBoxLegend />
                    )}
                    
                    {/* 操作ヒント */}
                    <div className="bg-blue-50 border border-blue-200 rounded p-2 text-xs text-blue-800">
                      💡 <strong>画像をダブルクリック</strong>すると拡大表示できます（ズーム・回転・移動が可能）
                    </div>
                    
                    {/* 画像 + バウンディングボックス */}
                    <div className="border rounded-lg overflow-hidden bg-gray-50 p-2">
                      {ocrResult.bounding_boxes && ocrResult.bounding_boxes.length > 0 ? (
                        <BoundingBoxOverlay
                          imageUrl={imageUrl}
                          boundingBoxes={ocrResult.bounding_boxes}
                          selectedField={undefined}
                          showLabels={showLabels}
                          showDebugNumbers={debugMode}
                          onFieldSelect={(fieldName) => {
                            console.log('選択フィールド:', fieldName);
                          }}
                          onDoubleClick={() => setShowImageModal(true)}
                        />
                      ) : (
                        <img 
                          src={imageUrl} 
                          alt={file.filename}
                          className="w-full h-auto object-contain cursor-pointer"
                          style={{ maxHeight: 'calc(95vh - 300px)' }}
                          onDoubleClick={() => setShowImageModal(true)}
                          title="ダブルクリックで拡大表示"
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center p-8">
                    <ImageIcon className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">画像を読み込み中...</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 右側: 構造化データ編集 */}
          <div className="w-1/2 p-4 overflow-y-auto">
            <div className="space-y-4">
              {/* ファイル種別表示 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    {ocrResult.file_type ? FILE_TYPE_LABELS[ocrResult.file_type] : '未設定'}
                  </CardTitle>
                </CardHeader>
              </Card>

              {/* ファイル種別が未設定の場合の警告 */}
              {!ocrResult.file_type && (
                <Card className="border-orange-500 bg-orange-50">
                  <CardHeader>
                    <CardTitle className="text-base text-orange-700 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      ファイル種別が未設定です
                    </CardTitle>
                    <CardDescription className="text-orange-600">
                      正しいOCR結果を表示するため、ファイルアップロード時にファイル種別を選択してください。
                    </CardDescription>
                  </CardHeader>
                </Card>
              )}

              {/* 検査成績表の場合 */}
              {(ocrResult.file_type === 'inspection_report') && (
                <>
                  {/* 基本情報 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">基本情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="product_grade">グレード(製品名)</Label>
                      <Input
                        id="product_grade"
                        value={editedData.product_grade}
                        onChange={(e) => handleFieldChange('product_grade', e.target.value)}
                        placeholder="例: NM-810FC"
                      />
                    </div>
                    <div>
                          <Label htmlFor="declared_quantity">本数 (申告値)</Label>
                      <Input
                            id="declared_quantity"
                            type="number"
                            value={editedData.declared_quantity || ''}
                            onChange={(e) => handleFieldChange('declared_quantity', e.target.value ? parseInt(e.target.value) : null)}
                            placeholder="例: 15"
                      />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="container_serial_no_text">容器番号 (シリアルNo.)</Label>
                      <Input
                        id="container_serial_no_text"
                        value={editedData.container_serial_no_text}
                        onChange={(e) => handleFieldChange('container_serial_no_text', e.target.value)}
                        placeholder="例: 252096-252110 または 252296"
                      />
                    </div>
                    <div>
                          <Label htmlFor="inspection_date">検査日</Label>
                      <Input
                            id="inspection_date"
                            type="date"
                            value={editedData.inspection_date || ''}
                            onChange={(e) => handleFieldChange('inspection_date' as any, e.target.value)}
                            placeholder="検査実施日"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 図面情報 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">図面情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label htmlFor="dimension_drawing_no">寸法測定箇所指定図番号</Label>
                    <Input
                      id="dimension_drawing_no"
                      value={editedData.dimension_drawing_no}
                      onChange={(e) => handleFieldChange('dimension_drawing_no', e.target.value)}
                      placeholder="例: LQZ-A06NC2010E-00 REV.C"
                          className="font-mono text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="assembly_drawing_no">組立・部品図番号</Label>
                    <Input
                      id="assembly_drawing_no"
                      value={editedData.assembly_drawing_no}
                      onChange={(e) => handleFieldChange('assembly_drawing_no', e.target.value)}
                      placeholder="例: LQZ-A06NC2010B-00 REV.G"
                          className="font-mono text-sm"
                    />
                  </div>
                </CardContent>
              </Card>

                  {/* 寸法測定結果（表示専用・編集不可） */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">寸法測定結果</CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {editedData.measurements.length}容器
                      </Badge>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => setShowDimensionDetail(true)}
                        disabled={editedData.measurements.length === 0}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                            詳細表示
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {editedData.measurements.length > 0 ? (
                        <div className="text-center py-4 text-muted-foreground">
                          <div className="text-sm">
                            寸法測定データが抽出されました
                      </div>
                          <div className="text-xs mt-1">
                            詳細は「詳細表示」ボタンから確認できます
                      </div>
                    </div>
                  ) : (
                        <div className="text-center py-4 text-muted-foreground">
                          寸法測定データが見つかりませんでした
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 検査結果 */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">非破壊・外観・色調検査結果</CardTitle>
                    {(editedData as any)?.containers?.length > 0 && (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => setShowInspectionResultsModal(true)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        全容器の詳細表示
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label htmlFor="ndt_inspection_result">非破壊検査結果（総合）</Label>
                      {getInspectionResultBadge(editedData.ndt_inspection_result)}
                    </div>
                    <Textarea
                      id="ndt_inspection_result"
                      value={editedData.ndt_inspection_result}
                      onChange={(e) => handleFieldChange('ndt_inspection_result', e.target.value)}
                      placeholder="例: 異常なし または 有"
                    />
                    {(editedData as any)?.containers?.length > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        💡 {(editedData as any).containers.length}容器分の詳細データは「全容器の詳細表示」から確認できます
                      </p>
                    )}
                  </div>
                      
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label htmlFor="appearance_inspection_result">外観検査結果（総合）</Label>
                      {getInspectionResultBadge(editedData.appearance_inspection_result)}
                    </div>
                    <Textarea
                      id="appearance_inspection_result"
                      value={editedData.appearance_inspection_result}
                      onChange={(e) => handleFieldChange('appearance_inspection_result', e.target.value)}
                      placeholder="例: 異常なし または 有"
                    />
                  </div>
                      
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label htmlFor="color_tone_inspection_result">色調検査結果（総合）</Label>
                      {getInspectionResultBadge(editedData.color_tone_inspection_result)}
                    </div>
                    <Textarea
                      id="color_tone_inspection_result"
                      value={editedData.color_tone_inspection_result}
                      onChange={(e) => handleFieldChange('color_tone_inspection_result', e.target.value)}
                      placeholder="例: 異常なし または 有"
                    />
                  </div>
                </CardContent>
              </Card>
                </>
              )}

              {/* ミルシート一覧の場合 */}
              {ocrResult.file_type === 'mill_sheet_list' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">ミルシート情報</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* グレード情報（照合項目） */}
                    <div>
                      <Label htmlFor="product_grade" className="text-sm font-medium">
                        製品グレード <Badge variant="secondary" className="ml-2">照合項目</Badge>
                      </Label>
                      <Input
                        id="product_grade"
                        value={editedData.product_grade || ''}
                        onChange={(e) => handleFieldChange('product_grade' as any, e.target.value)}
                        placeholder="例: NM-810FC, A5052TD-H32, SUS304"
                        className="bg-gray-50"
                      />
                    </div>
                    
                    {/* 部品情報（新形式：parts配列） */}
                    {(editedData as any).parts && (editedData as any).parts.length > 0 && (
                      <div className="mt-4">
                        <Label className="text-sm font-medium mb-2 block">
                          抽出された部品情報 <Badge variant="outline" className="ml-2">転記項目</Badge>
                        </Label>
                        <div className="space-y-2">
                          {(editedData as any).parts.map((part: any, index: number) => (
                            <div key={index} className="p-3 bg-gray-50 rounded border">
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <div className="text-xs text-gray-600 mb-1">部品名</div>
                                  <div className="font-medium">{part.part_name}</div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-600 mb-1">製造番号</div>
                                  <Input
                                    value={part.manufacturing_no || ''}
                                    onChange={(e) => {
                                      const newParts = [...(editedData as any).parts];
                                      newParts[index] = { ...newParts[index], manufacturing_no: e.target.value };
                                      handleFieldChange('parts' as any, newParts);
                                    }}
                                    placeholder="例: 680173"
                                    className="h-8"
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          💡 部品名と製造番号が対で抽出されています。製造番号は編集可能です。
                        </p>
                      </div>
                    )}

                    {/* 部品情報が抽出されなかった場合のメッセージ */}
                    {(!(editedData as any).parts || (editedData as any).parts.length === 0) && (
                      <div className="p-4 bg-yellow-50 border border-yellow-200 rounded">
                        <p className="text-sm text-yellow-800">
                          ⚠️ 部品情報が抽出されませんでした。OCR処理を再実行してください。
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* 材料検査成績表の場合 */}
              {ocrResult.file_type === 'material_inspection_report' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">材料検査情報</CardTitle>
                    <CardDescription className="text-sm text-muted-foreground">
                      作業番号と規格の2項目のみを抽出し、照合処理で使用されます
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    
                    <div>
                      <Label htmlFor="work_number" className="text-sm font-medium">
                        作業番号 <Badge variant="outline" className="ml-2">照合用</Badge>
                      </Label>
                      <Input
                        id="work_number"
                        value={editedData.work_number || ''}
                        onChange={(e) => handleFieldChange('work_number' as any, e.target.value)}
                        placeholder={editedData.work_number ? '' : "例: 680173, LOT-001234, W-2024-001"}
                        className="bg-blue-50"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        検査記録表の作業番号との照合に使用
                      </p>
                    </div>
                    
                    <div>
                      <Label htmlFor="material_specification" className="text-sm font-medium">
                        部品材質 <Badge variant="outline" className="ml-2">照合用</Badge>
                      </Label>
                      <Input
                        id="material_specification"
                        value={editedData.material_specification || ''}
                        onChange={(e) => handleFieldChange('material_specification' as any, e.target.value)}
                        placeholder={editedData.material_specification ? '' : "例: SUS304, A5052TD-H32, NM-810FC"}
                        className="bg-blue-50"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        検査成績表の材質との照合に使用
                      </p>
                    </div>
                    
                    {/* 部品情報（新機能） */}
                    {(editedData as any).parts && (editedData as any).parts.length > 0 && (
                      <div className="mt-4">
                        <Label className="text-sm font-medium mb-2 block">
                          抽出された部品情報 <Badge variant="outline" className="ml-2">照合用</Badge>
                        </Label>
                        <div className="space-y-3">
                          {(editedData as any).parts.map((part: any, index: number) => (
                            <div key={index} className="p-4 bg-blue-50 rounded border border-blue-200">
                              <div className="grid grid-cols-1 gap-3">
                                {/* 部品名（編集可能） */}
                                <div>
                                  <Label className="text-xs text-gray-600 mb-1 block">部品名</Label>
                                  <Input
                                    value={part.part_name || ''}
                                    onChange={(e) => {
                                      const newParts = [...(editedData as any).parts];
                                      newParts[index] = { ...newParts[index], part_name: e.target.value };
                                      handleFieldChange('parts' as any, newParts);
                                    }}
                                    placeholder="例: シェル, シェルフランジA, カバーリング"
                                    className="bg-white"
                                  />
                                </div>
                                
                                {/* 部品番号（編集可能） */}
                                <div>
                                  <Label className="text-xs text-gray-600 mb-1 block">部品番号</Label>
                                  <Input
                                    value={part.part_number || ''}
                                    onChange={(e) => {
                                      const newParts = [...(editedData as any).parts];
                                      newParts[index] = { ...newParts[index], part_number: e.target.value };
                                      handleFieldChange('parts' as any, newParts);
                                    }}
                                    placeholder="例: 680173, 063-19234"
                                    className="bg-white font-mono"
                                  />
                                </div>
                                
                                {/* 部品材質（編集可能） */}
                                <div>
                                  <Label className="text-xs text-gray-600 mb-1 block">部品材質</Label>
                                  <Input
                                    value={part.material || ''}
                                    onChange={(e) => {
                                      const newParts = [...(editedData as any).parts];
                                      newParts[index] = { ...newParts[index], material: e.target.value };
                                      handleFieldChange('parts' as any, newParts);
                                    }}
                                    placeholder="例: A5052TD-H32, SUS304"
                                    className="bg-white font-mono"
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 p-3 bg-yellow-50 rounded border border-yellow-200">
                          <p className="text-xs text-yellow-800">
                            💡 <strong>照合機能:</strong> 部品名と部品番号が検査記録表の製造番号と照合されます
                          </p>
                          <p className="text-xs text-yellow-700 mt-1">
                            • 部品名: シェル、シェルフランジA、シェルフランジB、カバーリング
                            • 部品番号: 製造番号との一致確認
                            • 部品材質: 材質規格との一致確認
                          </p>
                        </div>
                      </div>
                    )}

                </CardContent>
              </Card>
              )}
            </div>
          </div>
        </div>

        {/* フッター: 照合・転記ボタン */}
        <div className="p-6 pt-4 border-t">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              編集が完了したら「照合・転記」ボタンで受入検査記録表に反映します
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={onClose}>
                キャンセル
              </Button>
              <Button
                onClick={handleTransferData}
                disabled={transferring}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {transferring ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    処理中...
                  </>
                ) : (
                  <>
                    <ArrowRight className="h-4 w-4 mr-1" />
                    照合・転記
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
      
      {/* 寸法データ詳細モーダル */}
      <DimensionDetailModal
        isOpen={showDimensionDetail}
        onClose={() => setShowDimensionDetail(false)}
        measurements={editedData?.measurements || []}
        fileName={file.filename}
      />

      <InspectionResultsSimpleModal
        isOpen={showInspectionResultsModal}
        onClose={() => setShowInspectionResultsModal(false)}
        containers={(editedData as any)?.containers || []}
      />

    </Dialog>

    {/* 画像拡大表示モーダル */}
    {imageUrl && (
      <BoundingBoxModal
        isOpen={showImageModal}
        onClose={() => setShowImageModal(false)}
        imageUrl={imageUrl}
        boundingBoxes={ocrResult.bounding_boxes || []}
        filename={file.filename}
      />
    )}
    </>
  );
}

