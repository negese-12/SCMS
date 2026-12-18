import { useCallback, useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import { loadFaceModels, parseStoredDescriptor } from './faceUtils.js';

const MATCH_THRESHOLD = 0.55;

export default function FaceScan({ loadStudents, onMatch, busy, t }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const descriptorsRef = useRef([]);
  const tRef = useRef(t);
  const [status, setStatus] = useState(t('Loading face recognition...'));
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [registeredCount, setRegisteredCount] = useState(0);

  useEffect(()=>{tRef.current=t},[t]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      try {
        setStatus(tRef.current('Loading face recognition...'));
        await loadFaceModels();
        if (cancelled) return;

        setStatus(tRef.current('Loading registered student photos...'));
        const students = await loadStudents();
        const registered = [];
        let failedPhotos = 0;
        for (const student of students) {
          if (!student.photo_path) continue;
          try {
            const stored = parseStoredDescriptor(student.face_descriptor);
            if (stored) {
              registered.push({ student, descriptor: stored });
            } else {
              const photo = await faceapi.fetchImage(student.photo_path);
              const detection = await faceapi.detectSingleFace(
                photo,
                new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
              ).withFaceLandmarks(true).withFaceDescriptor();
              if (detection?.descriptor) registered.push({ student, descriptor: detection.descriptor });
              else failedPhotos += 1;
            }
          } catch (photoError) {
            failedPhotos += 1;
            console.warn(`Unable to load face for ${student.student_id}`, photoError);
          }
        }
        descriptorsRef.current = registered;
        setRegisteredCount(registered.length);
        if (cancelled) return;
        if (!registered.length) {
          setError(tRef.current('No registered student photos could be loaded.'));
          setStatus(tRef.current('Face Scan unavailable'));
          return;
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
        setWarning(failedPhotos ? tRef.current('Some registered student photos could not be loaded.') : '');
        setStatus(tRef.current('Capture & Verify Face'));
      } catch (cameraError) {
        if (cancelled) return;
        const denied = cameraError?.name === 'NotAllowedError' || cameraError?.name === 'SecurityError';
        setError(denied
          ? tRef.current('Camera permission denied. Allow camera access and try again.')
          : cameraError?.message || tRef.current('Unable to start the camera.'));
        setStatus(tRef.current('Face Scan unavailable'));
      }
    };

    initialize();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [loadStudents, stopCamera]);

  const captureAndVerify = async () => {
    if (busy || !videoRef.current || !descriptorsRef.current.length) return;
    setError('');
    setWarning('');
    setStatus(t('Scanning face...'));
    try {
      const detection = await faceapi.detectSingleFace(
        videoRef.current,
        new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
      ).withFaceLandmarks(true).withFaceDescriptor();
      if (!detection?.descriptor) {
        setError(t('No face detected. Position your face inside the guide and try again.'));
        setStatus(t('Capture & Verify Face'));
        return;
      }

      let closest = null;
      for (const registered of descriptorsRef.current) {
        const distance = faceapi.euclideanDistance(detection.descriptor, registered.descriptor);
        if (!closest || distance < closest.distance) closest = { ...registered, distance };
      }
      if (!closest || closest.distance > MATCH_THRESHOLD) {
        setError(t('No matching registered student face was found.'));
        setStatus(t('Capture & Verify Face'));
        return;
      }

      setStatus(t('Face matched. Verifying gate access...'));
      await onMatch(closest.student.student_id);
      setStatus(t('Capture & Verify Face'));
    } catch (scanError) {
      setError(scanError?.message || t('Unable to scan the face.'));
      setStatus(t('Capture & Verify Face'));
    }
  };

  return <div className="card mb-5 p-5">
    <div className="relative mx-auto aspect-[4/3] w-full max-w-xl overflow-hidden rounded-xl bg-slate-950">
      <video ref={videoRef} muted playsInline autoPlay className="h-full w-full object-cover -scale-x-100"/>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-[72%] w-[58%] rounded-[50%] border-2 border-dashed border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,.25)]"/>
      </div>
    </div>
    <p role="status" className="mt-3 text-center text-sm font-semibold text-slate-600">{t(status)}</p>
    {error&&<p role="alert" className="mt-2 text-center text-sm font-semibold text-red-600">{t(error)}</p>}
    {warning&&!error&&<p role="status" className="mt-2 text-center text-sm font-semibold text-amber-700">{t(warning)}</p>}
    <button type="button" className="btn btn-primary mt-4 w-full" disabled={busy||!registeredCount||Boolean(error)} onClick={captureAndVerify}>
      {busy?t('Verifying...'):t('Capture & Verify Face')}
    </button>
  </div>;
}
