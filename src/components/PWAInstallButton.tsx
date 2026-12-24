import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={() => void install()}
          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-[#C83E4D] hover:bg-[#B03240] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          ติดตั้งแอป Android
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5" />
          ติดตั้งบนมือถือ / APK
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4">
          <div className="w-full max-w-md bg-white border border-stone-200 rounded-xl p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-stone-950">
                  ติดตั้ง KomaLex Studio บนมือถือ / รับไฟล์ APK
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  รองรับทั้งการติดตั้งแอปแบบเต็มหน้าจอ (PWA) และสร้างไฟล์ .apk อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-stone-400 hover:text-stone-800"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-stone-700 leading-relaxed border-t border-stone-100 pt-3">
              {isIOS ? (
                <div>
                  <div className="font-semibold text-stone-900 mb-1">
                    ติดตั้งบน iPhone / iPad (Safari)
                  </div>
                  <p>
                    1. แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบด้านล่างของ Safari
                    <br />
                    2. เลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong>
                  </p>
                </div>
              ) : (
                <div>
                  <div className="font-semibold text-stone-900 mb-1">
                    วิธีที่ 1: ติดตั้งเป็นแอปเต็มหน้าจอบน Android ทันที (PWA)
                  </div>
                  <p>
                    เปิดลิงก์แอปนี้ใน Chrome บนมือถือ Android แล้วกดเมนู <strong>⋮ → ติดตั้งแอป (Install App)</strong>
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-stone-100">
                <div className="font-semibold text-stone-900 mb-1">
                  วิธีที่ 2: โหลดไฟล์ .apk อัตโนมัติจาก GitHub Actions
                </div>
                <p>
                  1. กดส่งโค้ดขึ้น GitHub รีโพซิทอรีของคุณ
                  <br />
                  2. เปิดแท็บ <strong>Actions → Build Android APK</strong> บน GitHub
                  <br />
                  3. รอบิลด์เสร็จ (~2 นาที) แล้วดาวน์โหลดไฟล์ <strong>KomaLex-Studio-APK</strong> มาติดตั้งบน Android ได้เลย
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors"
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-md">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>โหมดออฟไลน์ — กำลังใช้งานข้อมูลที่แคชไว้ (การสแกน OCR ต้องเชื่อมต่ออินเทอร์เน็ต)</span>
    </div>
  );
};
