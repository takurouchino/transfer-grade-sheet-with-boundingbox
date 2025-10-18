'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RotateCw, ZoomIn, ZoomOut, RefreshCcw, X } from 'lucide-react';
import { BoundingBoxOverlay, BoundingBoxLegend } from './bounding-box-overlay';
import { FieldBoundingBox } from '@/lib/types/ocr';

interface BoundingBoxModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  boundingBoxes: FieldBoundingBox[];
  filename?: string;
}

/**
 * バウンディングボックス拡大表示モーダル
 * ズーム・パン・回転機能付き
 */
export function BoundingBoxModal({ isOpen, onClose, imageUrl, boundingBoxes, filename }: BoundingBoxModalProps) {
  const [zoom, setZoom] = useState(100); // 100% - 300%
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const startDrag = useRef({ x: 0, y: 0 });
  const startPan = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // リセット関数
  const resetView = useCallback(() => {
    setZoom(100);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  }, []);

  // モーダルが閉じたらリセット
  useEffect(() => {
    if (!isOpen) {
      resetView();
    }
  }, [isOpen, resetView]);

  // マウスダウン（ドラッグ開始）
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 100) { // ズームイン時のみドラッグ可能
      setIsDragging(true);
      startDrag.current = { x: e.clientX, y: e.clientY };
      startPan.current = { x: pan.x, y: pan.y };
      e.preventDefault();
    }
  };

  // マウスムーブ（ドラッグ中）
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - startDrag.current.x;
    const dy = e.clientY - startDrag.current.y;
    setPan({ x: startPan.current.x + dx, y: startPan.current.y + dy });
  };

  // マウスアップ（ドラッグ終了）
  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // ホイールでズーム
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const newZoom = e.deltaY < 0 ? Math.min(300, zoom + 10) : Math.max(50, zoom - 10);
    setZoom(newZoom);
  };

  // 回転
  const rotateImage = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  // ズームイン
  const zoomIn = () => setZoom((prev) => Math.min(300, prev + 25));
  
  // ズームアウト
  const zoomOut = () => setZoom((prev) => Math.max(50, prev - 25));

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="h-[95vh] flex flex-col p-0" style={{ width: '1500px', maxWidth: '95vw' }}>
        <DialogHeader className="p-4 border-b flex flex-row items-center justify-between">
          <div>
            <DialogTitle className="text-lg font-semibold">
              原本拡大表示 {filename && `- ${filename}`}
            </DialogTitle>
            {boundingBoxes.length > 0 && (
              <p className="text-sm text-gray-600 mt-1">
                {boundingBoxes.length}個のバウンディングボックス表示中
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </DialogHeader>

        <div className="flex-1 flex flex-col overflow-hidden">
          {/* コントロールパネル */}
          <div className="flex items-center justify-center p-3 border-b bg-gray-50 space-x-3">
            <Button variant="outline" size="sm" onClick={zoomOut} disabled={zoom <= 50}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <input
              type="range"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              min={50}
              max={300}
              step={10}
              className="w-[200px] h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${((zoom - 50) / (300 - 50)) * 100}%, #d1d5db ${((zoom - 50) / (300 - 50)) * 100}%, #d1d5db 100%)`
              }}
            />
            <Button variant="outline" size="sm" onClick={zoomIn} disabled={zoom >= 300}>
              <ZoomIn className="h-4 w-4" />
            </Button>
            <span className="w-16 text-center text-sm font-medium">{zoom}%</span>

            <div className="border-l h-6 mx-2" />

            <Button variant="outline" size="sm" onClick={rotateImage} title="90度回転">
              <RotateCw className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={resetView}>
              <RefreshCcw className="h-4 w-4 mr-1" />
              リセット
            </Button>
          </div>

          {/* 画像表示エリア */}
          <div
            ref={containerRef}
            className="flex-1 overflow-hidden relative flex items-center justify-center bg-gray-100"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
          >
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100}) rotate(${rotation}deg)`,
                transformOrigin: 'center center',
                cursor: zoom > 100 ? (isDragging ? 'grabbing' : 'grab') : 'default',
                transition: isDragging ? 'none' : 'transform 0.1s ease-out',
              }}
              className="relative"
            >
              <BoundingBoxOverlay
                imageUrl={imageUrl}
                boundingBoxes={boundingBoxes}
                showLabels={true} // 拡大表示ではラベルを表示
              />
            </div>
          </div>

          {/* 操作説明 */}
          <div className="p-3 border-t bg-gray-50">
            <div className="flex items-center justify-between text-xs text-gray-600">
              <div className="flex items-center gap-4">
                <span>💡 マウスホイール: ズーム</span>
                <span>✋ ドラッグ: 移動（ズーム時）</span>
                <span>🔄 回転ボタン: 90度回転</span>
              </div>
              {boundingBoxes.length > 0 && <BoundingBoxLegend />}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
