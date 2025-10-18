-- バウンディングボックス情報を保存するカラムを追加
-- フェーズ2: バックエンド実装

-- uploaded_files テーブルにバウンディングボックスカラムを追加
ALTER TABLE uploaded_files 
ADD COLUMN IF NOT EXISTS ocr_bounding_boxes JSONB;

-- インデックス追加（検索高速化）
CREATE INDEX IF NOT EXISTS idx_uploaded_files_bounding_boxes 
ON uploaded_files USING GIN (ocr_bounding_boxes);

-- コメント追加
COMMENT ON COLUMN uploaded_files.ocr_bounding_boxes IS 
'OCR抽出データのバウンディングボックス情報（正規化座標0.0～1.0）';

-- バウンディングボックスのデータ構造例:
-- {
--   "bounding_boxes": [
--     {
--       "field_name": "product_grade",
--       "field_value": "NM-810FC",
--       "bounding_box": {
--         "x": 0.15,
--         "y": 0.08,
--         "width": 0.12,
--         "height": 0.03
--       },
--       "page_number": 1
--     }
--   ]
-- }


