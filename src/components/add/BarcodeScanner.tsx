import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Flashlight,
  FlashlightOff,
  SwitchCamera,
  AlertCircle,
  Loader2,
  ImagePlus,
} from 'lucide-react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { playScanSound } from '../../utils/sound';

interface BarcodeScannerProps {
  onBarcodeDetected: (barcode: string) => void;
  onManualEntryClick: () => void;
}

export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({
  onBarcodeDetected,
  onManualEntryClick,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const zxingControlsRef = useRef<IScannerControls | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isScanningRef = useRef<boolean>(true);
  const animationFrameRef = useRef<number | null>(null);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [errorTitle, setErrorTitle] = useState<string>('Camera Access Needed');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [retryCount, setRetryCount] = useState(0);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [imageScanError, setImageScanError] = useState<string | null>(null);

  useEffect(() => {
    isScanningRef.current = true;
    let active = true;

    async function acquireStream(): Promise<MediaStream> {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        const err = new Error('Camera API is unavailable in this browser context.');
        err.name = 'NotSupportedError';
        throw err;
      }

      if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasVideoInput = devices.some((d) => d.kind === 'videoinput');
        if (!hasVideoInput) {
          const err = new Error('No camera device detected');
          err.name = 'NotFoundError';
          throw err;
        }
      }

      try {
        return await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch (primaryErr: unknown) {
        const errName = (primaryErr as Error)?.name;
        if (
          errName === 'NotFoundError' ||
          errName === 'OverconstrainedError' ||
          errName === 'DevicesNotFoundError'
        ) {
          return await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }
        throw primaryErr;
      }
    }

    async function initCamera() {
      setIsInitializing(true);
      setErrorMessage('');
      setErrorTitle('Camera Access Needed');
      setTorchAvailable(false);
      setTorchOn(false);

      if (zxingControlsRef.current) {
        try {
          zxingControlsRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
        zxingControlsRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }

      try {
        const stream = await acquireStream();
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        setHasPermission(true);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();

          const track = stream.getVideoTracks()[0];
          const capabilities = (track?.getCapabilities?.() as { torch?: boolean }) || {};
          setTorchAvailable(Boolean(capabilities.torch));

          startDetectionLoop();
        }
      } catch (err: unknown) {
        if (!active) return;
        setHasPermission(false);
        const name = (err as Error)?.name;

        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setErrorTitle('Camera Permission Denied');
          setErrorMessage(
            'Allow camera access in your browser site settings, or use photo upload / manual entry below.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setErrorTitle('No Camera Detected');
          setErrorMessage(
            'No camera was found on this device. You can type a barcode below, upload a barcode photo, or add items manually.'
          );
        } else if (name === 'NotSupportedError') {
          setErrorTitle('Camera Unavailable');
          setErrorMessage(
            'Live camera scanning requires a secure (HTTPS) context with camera support. Enter a barcode or upload a photo below.'
          );
        } else {
          setErrorTitle('Camera Unavailable');
          setErrorMessage(
            'Unable to start the camera. You can enter the barcode below or switch to manual entry.'
          );
        }
      } finally {
        if (active) setIsInitializing(false);
      }
    }

    initCamera();

    return () => {
      active = false;
      isScanningRef.current = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      if (zxingControlsRef.current) {
        try {
          zxingControlsRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
        zxingControlsRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [facingMode, retryCount]);

  const startDetectionLoop = async () => {
    const hasNativeDetector =
      'BarcodeDetector' in window &&
      typeof (window as unknown as { BarcodeDetector: unknown }).BarcodeDetector === 'function';

    if (hasNativeDetector) {
      try {
        const BarcodeDetectorClass = (window as unknown as {
          BarcodeDetector: new (options?: { formats: string[] }) => {
            detect: (image: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
          };
        }).BarcodeDetector;

        const detector = new BarcodeDetectorClass({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code', 'code_128', 'code_39'],
        });

        const scanFrame = async () => {
          if (!isScanningRef.current) return;
          if (videoRef.current && videoRef.current.readyState >= 2) {
            try {
              const barcodes = await detector.detect(videoRef.current);
              if (barcodes.length > 0 && barcodes[0].rawValue) {
                const code = barcodes[0].rawValue.trim();
                if (code && isScanningRef.current) {
                  isScanningRef.current = false;
                  playScanSound();
                  onBarcodeDetected(code);
                  return;
                }
              }
            } catch {
              // Frame dropped or unreadable, continue
            }
          }
          if (isScanningRef.current) {
            animationFrameRef.current = requestAnimationFrame(scanFrame);
          }
        };

        animationFrameRef.current = requestAnimationFrame(scanFrame);
        return;
      } catch {
        // Fall through to ZXing fallback
      }
    }

    try {
      const codeReader = new BrowserMultiFormatReader();
      if (videoRef.current) {
        const controls = await codeReader.decodeFromVideoElement(
          videoRef.current,
          (result) => {
            if (!isScanningRef.current) return;
            if (result && result.getText()) {
              const code = result.getText().trim();
              if (code && isScanningRef.current) {
                isScanningRef.current = false;
                playScanSound();
                onBarcodeDetected(code);
              }
            }
          }
        );
        zxingControlsRef.current = controls;
      }
    } catch {
      // Video decode stopped or interrupted
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageScanError(null);

    const objectUrl = URL.createObjectURL(file);
    try {
      const codeReader = new BrowserMultiFormatReader();
      const result = await codeReader.decodeFromImageUrl(objectUrl);
      const code = result.getText().trim();
      if (code) {
        playScanSound();
        onBarcodeDetected(code);
      } else {
        setImageScanError('No barcode found in that image. Try a clearer photo or type it below.');
      }
    } catch {
      setImageScanError('Could not detect a barcode in that image. Try typing the digits below.');
    } finally {
      URL.revokeObjectURL(objectUrl);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleTorch = async () => {
    if (!streamRef.current || !torchAvailable) return;
    const track = streamRef.current.getVideoTracks()[0];
    try {
      const nextTorch = !torchOn;
      // @ts-expect-error torch is non-standard but supported in Chromium Android
      await track.applyConstraints({ advanced: [{ torch: nextTorch }] });
      setTorchOn(nextTorch);
    } catch {
      // Ignore torch errors
    }
  };

  const toggleCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCodeInput.trim()) {
      playScanSound();
      onBarcodeDetected(manualCodeInput.trim());
    }
  };

  return (
    <div className="flex flex-col items-center">
      {/* Scanner Viewport */}
      <div className="relative w-full aspect-square max-w-sm rounded-2xl overflow-hidden bg-slate-900 border border-[#E2E8F0]">
        <video
          ref={videoRef}
          playsInline
          muted
          className="w-full h-full object-cover"
        />

        {isInitializing && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/95 text-white p-4">
            <Loader2 className="w-8 h-8 animate-spin text-slate-300 mb-2" />
            <p className="text-xs font-medium">Starting camera...</p>
          </div>
        )}

        {hasPermission === false && !isInitializing && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white text-[#0F172A] p-6 text-center">
            <div className="p-3 rounded-xl bg-slate-100 border border-[#E2E8F0] text-[#334155] mb-3">
              {errorTitle === 'No Camera Detected' ? (
                <Camera className="w-6 h-6" />
              ) : (
                <AlertCircle className="w-6 h-6" />
              )}
            </div>
            <h4 className="text-base font-semibold mb-1">{errorTitle}</h4>
            <p className="text-xs text-[#64748B] mb-4 leading-relaxed max-w-xs">
              {errorMessage || 'Allow camera permission in browser to scan barcodes.'}
            </p>
            <div className="flex flex-col w-full gap-2">
              <button
                type="button"
                onClick={onManualEntryClick}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-semibold text-xs transition"
              >
                Use Manual Entry
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] font-semibold text-xs transition flex items-center justify-center gap-1.5"
              >
                <ImagePlus className="w-4 h-4 text-[#475569]" />
                <span>Scan Barcode from Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="w-full py-2 rounded-xl text-[#64748B] font-medium text-xs hover:text-[#0F172A] transition"
              >
                Retry Camera
              </button>
            </div>
          </div>
        )}

        {hasPermission && !isInitializing && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
            <div className="relative w-64 h-44 rounded-2xl border-2 border-white/70 shadow-[0_0_0_9999px_rgba(15,23,42,0.5)]">
              <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-white rounded-tl-lg" />
              <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-white rounded-tr-lg" />
              <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-white rounded-bl-lg" />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-white rounded-br-lg" />
              <div className="absolute left-3 right-3 top-1/2 h-0.5 bg-rose-500" />
            </div>
          </div>
        )}

        {hasPermission && (
          <div className="absolute bottom-3 left-0 right-0 z-10 flex items-center justify-center gap-4">
            {torchAvailable && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`p-3 rounded-full backdrop-blur-md transition ${
                  torchOn
                    ? 'bg-white text-[#0F172A]'
                    : 'bg-slate-900/60 text-white hover:bg-slate-900/80'
                }`}
                title="Toggle Torch"
                aria-label="Toggle Torch"
              >
                {torchOn ? <Flashlight className="w-5 h-5" /> : <FlashlightOff className="w-5 h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={toggleCamera}
              className="p-3 rounded-full bg-slate-900/60 backdrop-blur-md text-white hover:bg-slate-900/80 transition"
              title="Flip Camera"
              aria-label="Flip Camera"
            >
              <SwitchCamera className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
        aria-label="Upload barcode image"
      />

      {imageScanError && (
        <p className="text-xs text-rose-700 font-medium mt-2 text-center max-w-sm">
          {imageScanError}
        </p>
      )}

      <p className="text-xs text-[#64748B] mt-3 text-center">
        Point camera at EAN-13, EAN-8, UPC, or QR barcode
      </p>

      {/* Manual barcode input fallback */}
      <div className="w-full max-w-sm mt-4 pt-3 border-t border-[#E2E8F0]">
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            placeholder="Or type barcode (e.g. 8901262010053)"
            value={manualCodeInput}
            onChange={(e) => setManualCodeInput(e.target.value)}
            className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-mono text-[#0F172A] placeholder:text-slate-400 focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!manualCodeInput.trim()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1E293B] text-white font-semibold text-xs hover:bg-[#0F172A] disabled:opacity-40 transition"
          >
            Lookup
          </button>
        </form>
      </div>
    </div>
  );
};
