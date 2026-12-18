import { useCallback, useEffect, useRef, useState } from 'react';
import { detectFaceDescriptor } from './faceUtils.js';

export default function FaceCapture({ open, onOpenChange, photoPreview, onCapture, onClear, photoLabel='Student Photo', compactPreview=false, hideToggle=false, plain=false, t }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [capturedPreview, setCapturedPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const tRef = useRef(t);
  useEffect(()=>{tRef.current=t},[t]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!open) {
      stopCamera();
      return undefined;
    }
    const start = async () => {
      try {
        setError('');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 540 } },
          audio: false
        });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (cameraError) {
        const denied = cameraError?.name === 'NotAllowedError' || cameraError?.name === 'SecurityError';
        setError(denied
          ? tRef.current('Camera permission denied. Allow camera access and try again.')
          : cameraError?.message || tRef.current('Unable to start the camera.'));
      }
    };
    start();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, stopCamera]);

  const capture = async () => {
    if (!videoRef.current || busy) return;
    setBusy(true);
    setError('');
    try {
      const descriptor = await detectFaceDescriptor(videoRef.current);
      if (!descriptor) {
        setError(tRef.current('No face detected. Position your face inside the guide and try again.'));
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      canvas.getContext('2d').drawImage(videoRef.current, 0, 0);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .92));
      if (!blob) throw new Error(tRef.current('Unable to capture the photo.'));
      const file = new File([blob], `student-face-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const preview = canvas.toDataURL('image/jpeg', .92);
      setCapturedPreview(preview);
      stopCamera();
      onCapture(file, descriptor, preview);
    } catch (captureError) {
      setError(captureError?.message || tRef.current('Unable to capture the photo.'));
    } finally {
      setBusy(false);
    }
  };

  const retake = () => {
    setCapturedPreview('');
    onClear();
    onOpenChange(false);
    window.requestAnimationFrame(()=>onOpenChange(true));
  };

  const close = () => {
    stopCamera();
    onOpenChange(false);
  };

  const preview = capturedPreview || photoPreview;
  return <div className={plain?'':'rounded-xl border border-slate-200 p-3'}>
    {!hideToggle&&<div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-primary" onClick={()=>onOpenChange(!open)}>
        {open?t('Close Camera'):t('Open Camera / Capture Face')}
      </button>
      {capturedPreview&&<button type="button" className="btn" onClick={retake}>{t('Retake')}</button>}
    </div>}
    {hideToggle&&capturedPreview&&<div className="flex flex-wrap gap-2">
      <button type="button" className="btn" onClick={retake}>{t('Retake')}</button>
    </div>}
    {open&&<div className={`relative mt-3 aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-950 ${compactPreview?'mx-auto max-w-sm':''}`}>
      <video ref={videoRef} muted playsInline autoPlay className="h-full w-full object-cover -scale-x-100"/>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-[72%] w-[58%] rounded-[50%] border-2 border-dashed border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,.25)]"/>
      </div>
    </div>}
    {!open&&preview&&<img src={preview} alt={t(photoLabel)} className="mt-3 h-40 w-full rounded-xl object-cover"/>}
    {open&&<div className={`mt-3 flex flex-wrap gap-2 ${compactPreview?'mx-auto max-w-sm justify-center':''}`}>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={capture}>{busy?t('Capturing...'):t('Capture Photo')}</button>
      <button type="button" className="btn" onClick={close}>{t('Close Camera')}</button>
    </div>}
    {error&&<p role="alert" className="mt-2 text-sm font-semibold text-red-600">{t(error)}</p>}
  </div>;
}
