import { useCallback, useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import { loadFaceModels, parseStoredDescriptor } from './faceUtils.js';

const MATCH_THRESHOLD = 0.55;

export default function AttendanceFaceScan({ loadWorkers, onMatch, onClose, t }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const tRef = useRef(t);
  const [status, setStatus] = useState('Loading face recognition...');
  const [matchedWorker, setMatchedWorker] = useState('');
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  useEffect(() => { tRef.current = t; }, [t]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer;
    const initialize = async () => {
      try {
        await loadFaceModels();
        if (cancelled) return;

        const workers = await loadWorkers();
        const registered = [];
        let failedPhotos = 0;
        for (const worker of workers) {
          const photo = worker.photo_path || worker.photo_url || worker.photo;
          if (typeof photo !== 'string' || !photo) continue;
          try {
            const stored = parseStoredDescriptor(worker.face_descriptor);
            if (stored) {
              registered.push({ worker, descriptor: stored });
            } else {
              const image = await faceapi.fetchImage(photo);
              const detection = await faceapi.detectSingleFace(
                image,
                new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
              ).withFaceLandmarks(true).withFaceDescriptor();
              if (detection?.descriptor) registered.push({ worker, descriptor: detection.descriptor });
              else failedPhotos += 1;
            }
          } catch (photoError) {
            failedPhotos += 1;
            console.warn(`Unable to load face for worker ${worker.id}`, photoError);
          }
          if (cancelled) return;
        }
        if (cancelled) return;
        if (!registered.length) {
          throw new Error(tRef.current('No registered worker photos could be loaded.'));
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(tRef.current('Camera is not supported by this browser.'));
        }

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
        if (cancelled) return;
        if (failedPhotos) setWarning(tRef.current('Some registered worker photos could not be loaded.'));
        setStatus('Scanning worker face...');

        const scan = async () => {
          if (cancelled) return;
          try {
            if (videoRef.current?.readyState >= 2) {
              const detection = await faceapi.detectSingleFace(
                videoRef.current,
                new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
              ).withFaceLandmarks(true).withFaceDescriptor();
              if (cancelled) return;
              if (detection?.descriptor) {
                let closest = null;
                for (const candidate of registered) {
                  const distance = faceapi.euclideanDistance(detection.descriptor, candidate.descriptor);
                  if (!closest || distance < closest.distance) closest = { ...candidate, distance };
                }
                if (closest && closest.distance <= MATCH_THRESHOLD) {
                  stopCamera();
                  setMatchedWorker(closest.worker.full_name);
                  setStatus('Matched:');
                  try {
                    await onMatch(closest.worker);
                  } catch (matchError) {
                    setError(matchError.message || tRef.current('Unable to record attendance.'));
                  }
                  return;
                }
              }
            }
          } catch (scanError) {
            if (cancelled) return;
            setError(scanError.message || tRef.current('Unable to scan the face.'));
            stopCamera();
            return;
          }
          timer = window.setTimeout(scan, 700);
        };
        scan();
      } catch (cameraError) {
        if (cancelled) return;
        const denied = cameraError?.name === 'NotAllowedError' || cameraError?.name === 'SecurityError';
        setError(denied
          ? tRef.current('Camera permission denied. Allow camera access and try again.')
          : cameraError?.message || tRef.current('Unable to start the camera.'));
        setStatus(tRef.current('Face Scan unavailable'));
        stopCamera();
      }
    };

    initialize();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stopCamera();
    };
  }, [loadWorkers, onMatch, stopCamera]);

  return <section className="card mb-5 max-w-xl p-4 sm:p-5" aria-label={t('Scan Face (Camera)')}>
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200" role="status" aria-live="polite">
        <span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${error ? 'bg-red-500' : matchedWorker ? 'bg-emerald-500' : 'animate-pulse bg-emerald-500'}`}/>
        {matchedWorker ? <>{t('Matched:')} {matchedWorker}</> : t(status)}
      </p>
      <button type="button" className="btn shrink-0" onClick={onClose} aria-label={t('Close Camera Preview')}>×</button>
    </div>
    <div className="relative mx-auto mt-3 aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-950">
      <video ref={videoRef} muted playsInline autoPlay className="h-full w-full object-cover -scale-x-100"/>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-[72%] w-[58%] rounded-[50%] border-2 border-dashed border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,.25)]"/>
      </div>
    </div>
    {warning && <p role="status" className="mt-2 text-sm text-amber-800 dark:text-amber-300">{t(warning)}</p>}
    {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600 dark:text-red-400">{t(error)}</p>}
  </section>;
}
