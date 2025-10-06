/**
 * データベース型定義 v2.0
 * 新しいテーブル構造に対応
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

// =====================================================
// テーブル型定義
// =====================================================

export interface Company {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  role: 'admin' | 'inspector' | 'operator' | 'viewer';
  department: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  company_id: string | null;
}

export interface UploadedFile {
  id: string;
  filename: string;
  storage_path: string;
  file_type: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report' | 'unassigned';
  uploaded_at: string;
  uploaded_by: string | null;
  related_record_id: string | null;
  file_size: number | null;
  mime_type: string | null;
  llm_validation_status: 'pass' | 'fail' | 'conditional_pass' | 'requires_review' | null;
  llm_validation_score: number | null;
  llm_validation_details: Json | null;
  extracted_date: string | null;
  ocr_extracted_data: Json | null;
  ocr_confidence_score: number | null;
  ocr_processing_status: 'pending' | 'processing' | 'success' | 'partial' | 'failed' | 'completed';
  created_at: string;
  updated_at: string;
}

export interface AcceptanceStandard {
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
  is_active: boolean;
  version: number;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeasurementLocation {
  id: string;
  acceptance_standard_id: string;
  code: string;
  name: string;
  method: string | null;
  tolerance: Json | null;  // { plus: number; minus: number }
  range: Json | null;      // { min: number; max: number }
  frequency: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppearanceInspectionItem {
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

export interface PartItem {
  id: string;
  acceptance_standard_id: string;
  category: string;
  display_name: string;
  field_key: string;
  data_type: string;
  reference_value: string | null;
  source_document: string | null;
  action_type: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AcceptanceInspectionRecord {
  id: string;
  product_grade: string | null;
  container_no_start: string | null;
  container_no_end: string | null;
  quantity: number | null;
  dimension_drawing: string | null;
  assembly_drawing: string | null;
  total_containers: number | null;
  passed_containers: number | null;
  failed_containers: number | null;
  ndt_result: string | null;
  appearance_result: string | null;
  color_tone_result: string | null;
  overall_pass_fail: boolean | null;
  inspection_report_file_id: string | null;
  mill_sheet_file_id: string | null;
  material_report_file_id: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  feedback_summary: Json | null;
  ocr_status: 'pending' | 'processing' | 'completed' | 'failed';
  ocr_processed_at: string | null;
  inspector_name: string | null;
  inspection_date: string | null;
  status: 'draft' | 'in_progress' | 'completed' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface DimensionMeasurementResult {
  id: string;
  inspection_record_id: string;
  container_no: string;
  measurement_location_id: string;
  measured_value: number | null;
  is_within_tolerance: boolean | null;
  ocr_confidence: number | null;
  manually_corrected: boolean;
  feedback_log: Json | null;
  created_at: string;
  updated_at: string;
}

export interface AppearanceInspectionResult {
  id: string;
  inspection_record_id: string;
  container_no: string;
  inspection_item_id: string;
  result: string | null;
  is_pass: boolean | null;
  ocr_confidence: number | null;
  manually_corrected: boolean;
  feedback_log: Json | null;
  created_at: string;
  updated_at: string;
}

export interface SystemConfig {
  id: string;
  category: string;
  key: string;
  value: string;
  data_type: 'string' | 'number' | 'boolean' | 'json';
  description: string | null;
  is_sensitive: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  action: string;
  table_name: string | null;
  record_id: string | null;
  old_values: Json | null;
  new_values: Json | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

// =====================================================
// Database型（Supabase型の統合）
// =====================================================

export interface Database {
  public: {
    Tables: {
      companies: {
        Row: Company;
        Insert: Omit<Company, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Company, 'id' | 'created_at' | 'updated_at'>>;
      };
      user_profiles: {
        Row: UserProfile;
        Insert: Omit<UserProfile, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<UserProfile, 'id' | 'created_at' | 'updated_at'>>;
      };
      uploaded_files: {
        Row: UploadedFile;
        Insert: Omit<UploadedFile, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<UploadedFile, 'id' | 'created_at' | 'updated_at'>>;
      };
      acceptance_standards: {
        Row: AcceptanceStandard;
        Insert: Omit<AcceptanceStandard, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<AcceptanceStandard, 'id' | 'created_at' | 'updated_at'>>;
      };
      measurement_locations: {
        Row: MeasurementLocation;
        Insert: Omit<MeasurementLocation, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<MeasurementLocation, 'id' | 'created_at' | 'updated_at'>>;
      };
      appearance_inspection_items: {
        Row: AppearanceInspectionItem;
        Insert: Omit<AppearanceInspectionItem, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<AppearanceInspectionItem, 'id' | 'created_at' | 'updated_at'>>;
      };
      part_items: {
        Row: PartItem;
        Insert: Omit<PartItem, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<PartItem, 'id' | 'created_at' | 'updated_at'>>;
      };
      acceptance_inspection_records: {
        Row: AcceptanceInspectionRecord;
        Insert: Omit<AcceptanceInspectionRecord, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<AcceptanceInspectionRecord, 'id' | 'created_at' | 'updated_at'>>;
      };
      dimension_measurement_results: {
        Row: DimensionMeasurementResult;
        Insert: Omit<DimensionMeasurementResult, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<DimensionMeasurementResult, 'id' | 'created_at' | 'updated_at'>>;
      };
      appearance_inspection_results: {
        Row: AppearanceInspectionResult;
        Insert: Omit<AppearanceInspectionResult, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<AppearanceInspectionResult, 'id' | 'created_at' | 'updated_at'>>;
      };
      system_config: {
        Row: SystemConfig;
        Insert: Omit<SystemConfig, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<SystemConfig, 'id' | 'created_at' | 'updated_at'>>;
      };
      audit_logs: {
        Row: AuditLog;
        Insert: Omit<AuditLog, 'id' | 'created_at'>;
        Update: never;
      };
    };
  };
}

// =====================================================
// ヘルパー型
// =====================================================

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type Inserts<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert'];
export type Updates<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update'];

// =====================================================
// 拡張型（join結果など）
// =====================================================

export interface MeasurementLocationWithDetails extends MeasurementLocation {
  tolerance_parsed?: { plus: number; minus: number };
  range_parsed?: { min: number; max: number };
}

export interface DimensionResultWithLocation extends DimensionMeasurementResult {
  measurement_location: MeasurementLocation;
}

export interface AppearanceResultWithItem extends AppearanceInspectionResult {
  inspection_item: AppearanceInspectionItem;
}

export interface InspectionRecordWithRelations extends AcceptanceInspectionRecord {
  dimension_results?: DimensionResultWithLocation[];
  appearance_results?: AppearanceResultWithItem[];
  inspection_report?: UploadedFile;
  mill_sheet?: UploadedFile;
  material_report?: UploadedFile;
}
