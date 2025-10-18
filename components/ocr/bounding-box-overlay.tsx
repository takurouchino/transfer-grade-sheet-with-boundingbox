'use client';

import React from 'react';
import { BoundingBox, FieldBoundingBox } from '@/lib/types/ocr';

interface BoundingBoxOverlayProps {
  imageUrl: string;                        // 文書画像URL
  boundingBoxes: FieldBoundingBox[];       // 位置情報配列
  selectedField?: string;                  // 選択中のフィールド
  onFieldSelect?: (fieldName: string) => void; // フィールド選択コールバック
  showLabels?: boolean;                    // ラベル表示フラグ（デフォルト: false）
  showDebugNumbers?: boolean;              // デバッグ番号表示（デフォルト: false）
  onDoubleClick?: () => void;              // ダブルクリックハンドラー
}

/**
 * バウンディングボックスオーバーレイコンポーネント
 * OCR抽出データの位置を視覚的に表示
 */
export function BoundingBoxOverlay({
  imageUrl,
  boundingBoxes,
  selectedField,
  onFieldSelect,
  showLabels = false,
  showDebugNumbers = false,
  onDoubleClick
}: BoundingBoxOverlayProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [imageDimensions, setImageDimensions] = React.useState({ width: 0, height: 0 });
  const [imageLoaded, setImageLoaded] = React.useState(false);

  // 画像読み込み完了時にサイズ取得
  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    setImageDimensions({
      width: img.naturalWidth,
      height: img.naturalHeight
    });
    setImageLoaded(true);
    console.log('=== 画像情報 ===', {
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      displayWidth: img.width,
      displayHeight: img.height,
      aspectRatio: (img.naturalWidth / img.naturalHeight).toFixed(2)
    });
  };

  // フィールドタイプに応じた色分け
  const getFieldColor = (fieldName: string) => {
    if (fieldName.includes('grade')) return 'border-blue-500 bg-blue-500/10';
    if (fieldName.includes('container') || fieldName.includes('serial')) return 'border-green-500 bg-green-500/10';
    if (fieldName.includes('quantity')) return 'border-purple-500 bg-purple-500/10';
    if (fieldName.includes('date')) return 'border-orange-500 bg-orange-500/10';
    return 'border-gray-500 bg-gray-500/10';
  };

  const getFieldHoverColor = (fieldName: string) => {
    if (fieldName.includes('grade')) return 'hover:bg-blue-500/20';
    if (fieldName.includes('container') || fieldName.includes('serial')) return 'hover:bg-green-500/20';
    if (fieldName.includes('quantity')) return 'hover:bg-purple-500/20';
    if (fieldName.includes('date')) return 'hover:bg-orange-500/20';
    return 'hover:bg-gray-500/20';
  };

  // 座標変換テスト用（デバッグ用）
  // 以下の変換パターンを試すことができます
  const COORDINATE_TRANSFORM = 'none' as 'none' | 'flip-y' | 'rotate-90' | 'rotate-180' | 'rotate-270';
  
  const transformCoordinates = (x: number, y: number, width: number, height: number) => {
    if (COORDINATE_TRANSFORM === 'flip-y') {
      // Y軸反転
      return { x, y: 1.0 - (y + height), width, height };
    } else if (COORDINATE_TRANSFORM === 'rotate-90') {
      // 90度回転
      return { x: y, y: 1.0 - (x + width), width: height, height: width };
    } else if (COORDINATE_TRANSFORM === 'rotate-180') {
      // 180度回転
      return { x: 1.0 - (x + width), y: 1.0 - (y + height), width, height };
    } else if (COORDINATE_TRANSFORM === 'rotate-270') {
      // 270度回転
      return { x: 1.0 - (y + height), y: x, width: height, height: width };
    } else {
      // none
      return { x, y, width, height };
    }
  };

  return (
    <div 
      ref={containerRef} 
      className="relative inline-block w-full cursor-pointer"
      onDoubleClick={onDoubleClick}
      title="ダブルクリックで拡大表示"
    >
      {/* 文書画像 */}
      <img 
        src={imageUrl} 
        alt="OCR対象文書" 
        className="w-full h-auto rounded-lg shadow-lg"
        onLoad={handleImageLoad}
        onError={() => {
          console.error('画像の読み込みに失敗しました:', imageUrl);
        }}
      />
      
      {/* バウンディングボックスレイヤー */}
      {imageLoaded && boundingBoxes.length > 0 && (
        <div className="absolute inset-0 pointer-events-none">
          {boundingBoxes.map((item, index) => {
            const originalBox = item.bounding_box;
            const { x, y, width, height } = transformCoordinates(
              originalBox.x,
              originalBox.y,
              originalBox.width,
              originalBox.height
            );
            const isSelected = item.field_name === selectedField;
            
            // デバッグ: 座標値をログ出力
            if (index === 0) {
              console.log('=== バウンディングボックス座標デバッグ ===');
              console.log('座標変換モード:', COORDINATE_TRANSFORM);
            }
            console.log(`[${index}] ${item.field_name}:`, {
              field_value: item.field_value,
              original_coordinates: { 
                x: originalBox.x, 
                y: originalBox.y, 
                width: originalBox.width, 
                height: originalBox.height 
              },
              transformed_coordinates: { x, y, width, height },
              percentage: {
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                width: `${width * 100}%`,
                height: `${height * 100}%`
              },
              pixel_estimate: imageDimensions.width > 0 ? {
                left: `${Math.round(x * imageDimensions.width)}px`,
                top: `${Math.round(y * imageDimensions.height)}px`,
                width: `${Math.round(width * imageDimensions.width)}px`,
                height: `${Math.round(height * imageDimensions.height)}px`
              } : 'N/A'
            });
            
            return (
              <div
                key={`${item.field_name}-${index}`}
                className={`
                  absolute border-2 transition-all pointer-events-auto cursor-pointer
                  ${isSelected 
                    ? 'border-blue-600 bg-blue-600/30 z-20 ring-2 ring-blue-400' 
                    : `${getFieldColor(item.field_name)} ${getFieldHoverColor(item.field_name)}`
                  }
                `}
                style={{
                  left: `${x * 100}%`,
                  top: `${y * 100}%`,
                  width: `${width * 100}%`,
                  height: `${height * 100}%`,
                }}
                onClick={() => {
                  console.log('バウンディングボックスクリック:', item.field_name);
                  onFieldSelect?.(item.field_name);
                }}
                onDoubleClick={() => {
                  console.log('バウンディングボックスダブルクリック');
                  onDoubleClick?.();
                }}
                title={`${item.field_name}: ${item.field_value} (ダブルクリックで拡大)`}
              >
                {/* フィールドラベル（showLabelsがtrueの場合のみ表示） */}
                {showLabels && (
                  <div 
                    className={`
                      absolute -top-7 left-0 
                      px-2 py-1 rounded text-xs font-medium
                      whitespace-nowrap pointer-events-none
                      ${isSelected 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-black/70 text-white'
                      }
                    `}
                    style={{
                      maxWidth: '200px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    <span className="font-semibold">{item.field_name}:</span>{' '}
                    <span>{String(item.field_value)}</span>
                  </div>
                )}

                {/* 選択インジケーター */}
                {isSelected && (
                  <div className="absolute top-0 right-0 w-3 h-3 bg-blue-600 rounded-full -mt-1.5 -mr-1.5 animate-pulse" />
                )}

                {/* デバッグ用番号表示 */}
                {showDebugNumbers && (
                  <div className="absolute top-0 left-0 bg-red-600 text-white text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full">
                    {index}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* バウンディングボックスがない場合のメッセージ */}
      {imageLoaded && boundingBoxes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/5 rounded-lg pointer-events-none">
          <div className="bg-white/90 px-4 py-2 rounded shadow-lg text-sm text-gray-600">
            バウンディングボックス情報がありません
          </div>
        </div>
      )}

      {/* 読み込み中表示 */}
      {!imageLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded-lg">
          <div className="flex flex-col items-center gap-2">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="text-sm text-gray-600">画像を読み込んでいます...</p>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * バウンディングボックス凡例コンポーネント
 */
export function BoundingBoxLegend() {
  const legendItems = [
    { label: '製品グレード', color: 'border-blue-500 bg-blue-500/10' },
    { label: '容器番号', color: 'border-green-500 bg-green-500/10' },
    { label: '数量', color: 'border-purple-500 bg-purple-500/10' },
    { label: '日付', color: 'border-orange-500 bg-orange-500/10' },
    { label: 'その他', color: 'border-gray-500 bg-gray-500/10' },
  ];

  return (
    <div className="flex flex-wrap gap-3 p-3 bg-gray-50 rounded-lg">
      <span className="text-sm font-medium text-gray-700">凡例:</span>
      {legendItems.map((item) => (
        <div key={item.label} className="flex items-center gap-2">
          <div className={`w-4 h-4 border-2 ${item.color} rounded`}></div>
          <span className="text-xs text-gray-600">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

