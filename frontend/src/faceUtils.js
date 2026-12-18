import * as faceapi from '@vladmandic/face-api';

let modelsPromise;

export function loadFaceModels() {
  if (!modelsPromise) {
    modelsPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri('/models'),
      faceapi.nets.faceRecognitionNet.loadFromUri('/models')
    ]);
  }
  return modelsPromise;
}

export async function detectFaceDescriptor(input) {
  await loadFaceModels();
  const detection = await faceapi.detectSingleFace(
    input,
    new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
  ).withFaceLandmarks(true).withFaceDescriptor();
  return detection?.descriptor ? Array.from(detection.descriptor) : null;
}

export async function descriptorFromFile(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await faceapi.fetchImage(objectUrl);
    return await detectFaceDescriptor(image);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function parseStoredDescriptor(value) {
  try {
    const descriptor = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(descriptor) && descriptor.length === 128
      ? Float32Array.from(descriptor)
      : null;
  } catch {
    return null;
  }
}
