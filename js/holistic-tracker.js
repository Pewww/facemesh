// Holistic Tracker — MediaPipe Holistic wrapper

export async function initTracker(videoElement, onResults) {
  const holistic = new window.Holistic({
    locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/holistic/${file}`;
    }
  });

  holistic.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    enableSegmentation: true,
    smoothSegmentation: true,
    refineFaceLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
  });

  holistic.onResults(onResults);

  const camera = new window.Camera(videoElement, {
    onFrame: async () => {
      await holistic.send({ image: videoElement });
    },
    width: 1280,
    height: 720
  });

  await camera.start();

  // Return cleanup function
  return () => {
    camera.stop();
    holistic.close();
  };
}
