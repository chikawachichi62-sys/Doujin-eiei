import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Plus,
  ScanText,
  Sparkles,
} from 'lucide-react';
import { MangaBubble, ReadingOrder } from '../types';
import { SAMPLE_MANGA_PAGES } from '../data/doujinGlossarySeed';

interface MangaCanvasProps {
  imageSrc: string;
  imageLabel: string;
  bubbles: MangaBubble[];
  selectedBubbleId: string | null;
  readingOrder: ReadingOrder;
  isScanning: boolean;
  isExporting: boolean;
  scanError: string | null;
  onSelectBubble: (id: string | null) => void;
  onUpdateBubbleBounds: (id: string, bounds: { x: number; y: number; width: number; height: number }) => void;
  onAddManualBubble: (x: number, y: number) => void;
  onUploadFile: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
  onRunOcr: () => void;
  onSortReadingOrder: () => void;
  onExportPng: (stageWidth: number) => void;
}

type DragState =
  | {
      mode: 'move';
      id: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      width: number;
      height: number;
    }
  | {
      mode: 'resize';
      id: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    }
  | null;

export function MangaCanvas({
  imageSrc,
  imageLabel,
  bubbles,
  selectedBubbleId,
  readingOrder,
  isScanning,
  isExporting,
  scanError,
  onSelectBubble,
  onUpdateBubbleBounds,
  onAddManualBubble,
  onUploadFile,
  onSelectSample,
  onRunOcr,
  onSortReadingOrder,
  onExportPng,
}: MangaCanvasProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stageWidth, setStageWidth] = useState(640);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showOrderNumbers, setShowOrderNumbers] = useState(true);
  const [overlayBlend, setOverlayBlend] = useState(100);
  const [isAddMode, setIsAddMode] = useState(false);
  const [dragState, setDragState] = useState<DragState>(null);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [imageSrc]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setStageWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const dxNorm = ((e.clientX - dragState.startClientX) / rect.width) * 1000;
      const dyNorm = ((e.clientY - dragState.startClientY) / rect.height) * 1000;

      if (dragState.mode === 'move') {
        const nextX = Math.max(0, Math.min(1000 - dragState.width, dragState.origX + dxNorm));
        const nextY = Math.max(0, Math.min(1000 - dragState.height, dragState.origY + dyNorm));
        onUpdateBubbleBounds(dragState.id, {
          x: Math.round(nextX),
          y: Math.round(nextY),
          width: dragState.width,
          height: dragState.height,
        });
      } else {
        const nextW = Math.max(55, Math.min(1000 - dragState.origX, dragState.origW + dxNorm));
        const nextH = Math.max(45, Math.min(1000 - dragState.origY, dragState.origH + dyNorm));
        onUpdateBubbleBounds(dragState.id, {
          x: dragState.origX,
          y: dragState.origY,
          width: Math.round(nextW),
          height: Math.round(nextH),
        });
      }
    };

    const handlePointerUp = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragState, onUpdateBubbleBounds]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isAddMode) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 1000;
    const clickY = ((e.clientY - rect.top) / rect.height) * 1000;
    onAddManualBubble(Math.max(0, Math.min(820, Math.round(clickX - 85))), Math.max(0, Math.min(840, Math.round(clickY - 75))));
    setIsAddMode(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadFile(file);
    }
  };

  const fontScale = stageWidth / 640;

  return (
    <div className="flex flex-col h-full bg-white border border-stone-200/90 rounded-xl overflow-hidden">
      {/* Compact Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-stone-200 bg-[#FAF9F6]">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-200 hover:border-stone-300 hover:text-stone-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            อัปโหลดหน้ามังงะ
          </button>

          <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg">
            {SAMPLE_MANGA_PAGES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  imageSrc === sample.imageUrl
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {sample.id === 'sample-club' ? 'ตัวอย่าง: ชมรมโดจิน' : 'ตัวอย่าง: แฟนตาซี'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRunOcr}
            disabled={isScanning || !imageSrc}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#C83E4D] hover:bg-[#B03240] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                กำลังสแกน OCR & แปล...
              </>
            ) : (
              <>
                <ScanText className="w-3.5 h-3.5" />
                OCR อ่านภาพ + แปลทั้งหน้า
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onExportPng(stageWidth)}
            disabled={isExporting || !imageSrc}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-800 bg-white border border-stone-200 hover:border-stone-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="ส่งออกหน้ามังงะที่ฝังฟอนต์คำแปลแล้วเป็นไฟล์ PNG"
          >
            {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            ส่งออก PNG
          </button>
        </div>
      </div>

      {/* Secondary Canvas Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-stone-100 bg-white text-xs text-stone-600">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-medium text-stone-800 truncate max-w-[200px]">{imageLabel}</span>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <span className="font-mono-num">
            {bubbles.length} ช่องคำพูด
          </span>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <span>เรียงอ่าน {readingOrder === 'rtl' ? 'ขวา → ซ้าย (มังงะ)' : 'ซ้าย → ขวา (เว็บตูน)'}</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsAddMode((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              isAddMode
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            {isAddMode ? 'คลิกบนภาพเพื่อวางช่อง' : 'เพิ่มช่องเอง'}
          </button>

          <button
            type="button"
            onClick={onSortReadingOrder}
            disabled={bubbles.length < 2}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 text-stone-700 hover:border-stone-300 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            title="จัดลำดับหมายเลขช่องคำพูดใหม่ตามทิศทางการอ่านมังงะ"
          >
            <ArrowDownUp className="w-3.5 h-3.5" />
            เรียงลำดับช่อง
          </button>

          <button
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 text-stone-700 hover:border-stone-300 transition-colors whitespace-nowrap shrink-0"
          >
            {showOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {showOverlay ? 'ซ่อนคำแปล' : 'แสดงคำแปล'}
          </button>

          <label className="inline-flex items-center gap-1.5 text-stone-500">
            <span>ความทึบ:</span>
            <input
              type="range"
              min={15}
              max={100}
              value={overlayBlend}
              onChange={(e) => setOverlayBlend(Number(e.target.value))}
              className="w-16 accent-[#C83E4D]"
              aria-label="ความทึบของคำแปลบนช่องคำพูด"
            />
            <span className="font-mono-num w-8 text-right">{overlayBlend}%</span>
          </label>

          <button
            type="button"
            onClick={() => setShowOrderNumbers((v) => !v)}
            className={`px-2 py-1 rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showOrderNumbers
                ? 'border-stone-300 bg-stone-100 text-stone-900'
                : 'border-stone-200 text-stone-500 hover:text-stone-800'
            }`}
          >
            เลขลำดับ
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {scanError && (
        <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
          <span>{scanError}</span>
        </div>
      )}

      {/* Interactive Manga Canvas Stage */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="flex-1 overflow-auto bg-[#ECEAE4] p-4 md:p-6 flex items-start justify-center"
      >
        <div
          ref={stageRef}
          onClick={handleStageClick}
          className={`relative w-full max-w-[680px] select-none bg-white shadow-sm border border-stone-300/80 ${
            isAddMode ? 'cursor-crosshair' : ''
          }`}
        >
          {!imageFailed && imageSrc ? (
            <img
              src={imageSrc}
              alt={imageLabel}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setImageFailed(true)}
              className="block w-full h-auto pointer-events-none"
            />
          ) : (
            <div className="aspect-[3/4] w-full flex flex-col items-center justify-center gap-3 bg-stone-100 text-stone-500 p-8 text-center">
              <ImagePlus className="w-10 h-10 text-stone-400" />
              <p className="text-sm font-medium text-stone-700">ลากวางไฟล์ภาพมังงะ หรือคลิกปุ่มอัปโหลดด้านบน</p>
              <p className="text-xs text-stone-500">รองรับไฟล์ PNG, JPG, WEBP สำหรับสแกน OCR และฝังคำแปลอัตโนมัติ</p>
            </div>
          )}

          {/* Scanning Overlay */}
          {isScanning && (
            <div className="absolute inset-0 bg-stone-950/35 backdrop-blur-[1px] flex flex-col items-center justify-center gap-3 text-white z-30">
              <div className="bg-stone-950/90 border border-white/15 rounded-xl px-5 py-4 flex items-center gap-3 shadow-lg">
                <Sparkles className="w-5 h-5 text-rose-400 animate-pulse" />
                <div>
                  <p className="text-sm font-semibold">กำลังอ่านข้อความ OCR และแปลบริบทโดจิน...</p>
                  <p className="text-xs text-stone-300 mt-0.5">
                    ตรวจจับตำแหน่งช่องคำพูด เรียงลำดับมังงะ และวิเคราะห์ไวยากรณ์ทุกช่อง
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Speech Bubble Overlays */}
          {showOverlay &&
            bubbles.map((bubble) => {
              const isSelected = bubble.id === selectedBubbleId;
              const st = bubble.style;
              const borderRadius =
                st.shape === 'oval'
                  ? '9999px'
                  : st.shape === 'rounded'
                  ? '14px'
                  : st.shape === 'box'
                  ? '2px'
                  : '0px';

              const strokeShadow =
                st.strokeWidth > 0
                  ? `${st.strokeWidth}px 0 0 ${st.strokeColor}, -${st.strokeWidth}px 0 0 ${st.strokeColor}, 0 ${st.strokeWidth}px 0 ${st.strokeColor}, 0 -${st.strokeWidth}px 0 ${st.strokeColor}, ${st.strokeWidth}px ${st.strokeWidth}px 0 ${st.strokeColor}, -${st.strokeWidth}px -${st.strokeWidth}px 0 ${st.strokeColor}`
                  : undefined;

              return (
                <div
                  key={bubble.id}
                  onPointerDown={(e) => {
                    if (isAddMode) return;
                    e.stopPropagation();
                    onSelectBubble(bubble.id);
                    setDragState({
                      mode: 'move',
                      id: bubble.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: bubble.x,
                      origY: bubble.y,
                      width: bubble.width,
                      height: bubble.height,
                    });
                  }}
                  style={{
                    left: `${bubble.x / 10}%`,
                    top: `${bubble.y / 10}%`,
                    width: `${bubble.width / 10}%`,
                    height: `${bubble.height / 10}%`,
                    transform: st.rotation !== 0 ? `rotate(${st.rotation}deg)` : undefined,
                    opacity: overlayBlend / 100,
                  }}
                  className={`absolute flex items-center justify-center cursor-move transition-shadow ${
                    isSelected
                      ? 'z-20 ring-2 ring-[#C83E4D] ring-offset-1'
                      : 'z-10 hover:ring-1 hover:ring-stone-500/70'
                  }`}
                >
                  {/* Cleaning Mask Layer */}
                  {st.shape !== 'none' && st.maskOpacity > 0 && (
                    <div
                      style={{
                        backgroundColor: st.backgroundColor,
                        opacity: st.maskOpacity,
                        borderRadius,
                      }}
                      className="absolute inset-0 pointer-events-none"
                    />
                  )}

                  {/* Typeset Thai Text */}
                  <div
                    style={{
                      fontFamily: st.fontFamily,
                      fontSize: `${Math.max(9, st.fontSize * fontScale)}px`,
                      lineHeight: st.lineHeight,
                      letterSpacing: `${st.letterSpacing}px`,
                      fontWeight: st.fontWeight,
                      fontStyle: st.fontStyle,
                      textAlign: st.textAlign,
                      color: st.textColor,
                      padding: `${st.padding * fontScale}px`,
                      textShadow: strokeShadow,
                    }}
                    className="relative z-10 w-full h-full flex items-center justify-center overflow-hidden whitespace-pre-wrap break-words pointer-events-none"
                  >
                    <span className="w-full">{bubble.translatedText || bubble.originalText}</span>
                  </div>

                  {/* Order Number Indicator */}
                  {showOrderNumbers && (
                    <span
                      className={`absolute -top-2.5 -left-2.5 w-5 h-5 rounded-full text-[11px] font-mono-num font-semibold flex items-center justify-center pointer-events-none ${
                        isSelected
                          ? 'bg-[#C83E4D] text-white'
                          : 'bg-stone-900/90 text-white'
                      }`}
                    >
                      {bubble.order}
                    </span>
                  )}

                  {/* Resize Corner Handle */}
                  {isSelected && (
                    <button
                      type="button"
                      aria-label="ปรับขนาดช่องคำพูด"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragState({
                          mode: 'resize',
                          id: bubble.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          origX: bubble.x,
                          origY: bubble.y,
                          origW: bubble.width,
                          origH: bubble.height,
                        });
                      }}
                      className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-sm bg-[#C83E4D] border-2 border-white cursor-nwse-resize z-30 shadow-xs"
                    />
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
