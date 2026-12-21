const VISION_ASSET_BASE_URL = new URL(
  "../vendor/mediapipe/1.2.3/",
  document.currentScript.src,
);

document.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("cameraModal");
  const video = document.getElementById("cameraVideo");
  const canvas = document.getElementById("photoCanvas");
  const frame = document.querySelector(".camera_frame");
  const guide = document.querySelector(".face_guide");
  const shutter = document.getElementById("shutterButton");
  const countdown = document.getElementById("countdown");
  const status = document.getElementById("cameraStatus");
  const nameForm = document.getElementById("nameForm");
  const nameInput = document.getElementById("playerName");
  const signInSound = new Audio("./audio/sign_in.mp3");
  signInSound.preload = "auto";
  const cameraSound = new Audio("./audio/canmera_sound.mp3");
  cameraSound.preload = "auto";

  if (
    !modal ||
    !video ||
    !canvas ||
    !frame ||
    !guide ||
    !shutter ||
    !countdown ||
    !status ||
    !nameForm ||
    !nameInput
  )
    return;

  let cameraStream;
  let faceDetector;
  let gestureRecognizer;
  let loadingDetectors;
  let detectionFrame = 0;
  let lastVideoTime = -1;
  let lastDetectionAt = 0;
  let centeredFrames = 0;
  let victoryFrames = 0;
  let faceIsAligned = false;
  let autoCaptureStarted = false;
  let captureInProgress = false;
  let capturedPhoto = false;
  let cameraModeActive = false;
  let navigationStarted = false;
  const nextGamePage = location.pathname.endsWith("/0_1_1.html")
    ? "./1_2.html"
    : "./0_2.html";

  const continueToNextPage = () => {
    if (navigationStarted) return;
    navigationStarted = true;
    window.location.href = nextGamePage;
  };

  const continueWithoutCamera = (error) => {
    console.error("Camera is unavailable.", error);
    cameraModeActive = false;
    cameraStream?.getTracks().forEach((track) => track.stop());
    cameraStream = null;
    shutter.hidden = true;
    status.textContent = "鏡頭無法使用，請選擇其他角色";
  };

  document.querySelectorAll(".make-link").forEach((makeLink) => {
    makeLink.addEventListener("click", (event) => {
      event.preventDefault();
      modal.hidden = false;
      modal.setAttribute("aria-hidden", "false");
    });
  });
  window.addEventListener("start-selected-camera", openCamera);
  window.addEventListener("start-character-name-entry", () => {
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    window.dispatchEvent(new Event("character-name-entry"));
    nameForm.hidden = false;
    shutter.disabled = true;
    nameInput.focus();
  });
  window.addEventListener("pause-selected-camera", () => {
    cameraModeActive = false;
    cancelAnimationFrame(detectionFrame);
  });

  async function openCamera() {
    cameraModeActive = true;
    if (cameraStream) {
      detectionLoop();
      return;
    }
    shutter.hidden = false;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    shutter.disabled = true;

    if (!navigator.mediaDevices?.getUserMedia) {
      continueWithoutCamera(
        new Error("此瀏覽器或本機檔案環境不支援鏡頭存取。"),
      );
      return;
    }

    let cameraRequest;
    let permissionTimeout;
    let permissionTimedOut = false;
    try {
      cameraRequest = navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 840 },
        },
      });
      const permissionTimeoutPromise = new Promise((resolve, reject) => {
        permissionTimeout = window.setTimeout(() => {
          permissionTimedOut = true;
          reject(new Error("等待鏡頭權限逾時。"));
        }, 15000);
      });
      cameraStream = await Promise.race([
        cameraRequest,
        permissionTimeoutPromise,
      ]);
      window.clearTimeout(permissionTimeout);
      video.srcObject = cameraStream;
      await video.play();
      shutter.disabled = false;
      status.textContent = "正在載入臉部偵測…";
      await loadDetectors();
    } catch (error) {
      window.clearTimeout(permissionTimeout);
      if (permissionTimedOut && cameraRequest) {
        cameraRequest
          .then((lateStream) =>
            lateStream.getTracks().forEach((track) => track.stop()),
          )
          .catch(() => {});
      }
      continueWithoutCamera(error);
    }
  }

  async function loadDetectors() {
    if (loadingDetectors) return loadingDetectors;
    loadingDetectors = (async () => {
      try {
        const { FilesetResolver, FaceDetector, GestureRecognizer } =
          await import(
            new URL("vision_bundle.mjs", VISION_ASSET_BASE_URL).href
          );
        const vision = await FilesetResolver.forVisionTasks(
          new URL("wasm", VISION_ASSET_BASE_URL).href,
        );
        faceDetector = await FaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: new URL(
              "../models/face_detector/blaze_face_short_range.tflite",
              VISION_ASSET_BASE_URL,
            ).href,
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          minDetectionConfidence: 0.55,
        });

        try {
          gestureRecognizer = await GestureRecognizer.createFromOptions(
            vision,
            {
              baseOptions: {
                modelAssetPath: new URL(
                  "../models/gesture_recognizer/gesture_recognizer.task",
                  VISION_ASSET_BASE_URL,
                ).href,
                delegate: "GPU",
              },
              runningMode: "VIDEO",
              numHands: 2,
              minHandDetectionConfidence: 0.55,
              minHandPresenceConfidence: 0.55,
              minTrackingConfidence: 0.5,
            },
          );
        } catch (error) {
          console.error("Gesture recognition could not be loaded:", error);
          status.textContent = "手勢偵測載入失敗，仍可使用拍照鍵";
        }

        if (!gestureRecognizer) shutter.disabled = false;
        detectionLoop();
      } catch (error) {
        console.error("Face detection could not be loaded:", error);
        guide.classList.remove("is_aligned");
        status.textContent = "臉部偵測載入失敗，可直接手動拍照";
        shutter.disabled = false;
      }
    })();
    return loadingDetectors;
  }

  function detectionLoop() {
    if (
      !cameraModeActive ||
      !faceDetector ||
      video.hidden ||
      !video.srcObject ||
      capturedPhoto
    )
      return;

    const now = performance.now();
    if (
      video.readyState >= 2 &&
      video.currentTime !== lastVideoTime &&
      now - lastDetectionAt >= 100
    ) {
      lastVideoTime = video.currentTime;
      lastDetectionAt = now;
      try {
        const detections = faceDetector.detectForVideo(video, now).detections;
        updateFacePosition(detections[0]?.boundingBox);
        if (gestureRecognizer) {
          const result = gestureRecognizer.recognizeForVideo(video, now);
          updateVictoryGesture(result.gestures);
        }
      } catch (error) {
        console.error("Camera detection failed:", error);
        status.textContent = "偵測暫時無法使用，可直接手動拍照";
        shutter.disabled = false;
        return;
      }
    }

    detectionFrame = requestAnimationFrame(detectionLoop);
  }

  function updateFacePosition(box) {
    if (!box) {
      centeredFrames = 0;
      faceIsAligned = false;
      guide.classList.remove("is_aligned");
      if (!captureInProgress) {
        status.textContent = "萬聖節cos無臉男是老梗了呢";
        shutter.disabled = false;
      }
      return;
    }

    const previewWidth = frame.clientWidth;
    const previewHeight = frame.clientHeight;
    const scale = Math.max(
      previewWidth / video.videoWidth,
      previewHeight / video.videoHeight,
    );
    const cropX = (video.videoWidth * scale - previewWidth) / 2;
    const cropY = (video.videoHeight * scale - previewHeight) / 2;
    const zoom =
      Number.parseFloat(
        getComputedStyle(video).getPropertyValue("--camera-zoom"),
      ) || 1;
    const mirroredCenterX = video.videoWidth - (box.originX + box.width / 2);
    const unzoomedX = mirroredCenterX * scale - cropX;
    const unzoomedY = (box.originY + box.height / 2) * scale - cropY;
    const centerX = (unzoomedX - previewWidth / 2) * zoom + previewWidth / 2;
    const centerY = (unzoomedY - previewHeight / 2) * zoom + previewHeight / 2;
    const distanceFromCenter = Math.hypot(
      centerX - previewWidth / 2,
      centerY - previewHeight / 2,
    );
    const faceWidth = box.width * scale * zoom;
    const faceIsLargeEnough = faceWidth >= previewWidth * 0.2;
    const faceFitsGuide = faceWidth <= previewWidth * 0.7;
    const isCentered =
      distanceFromCenter <= previewWidth * 0.16 &&
      faceIsLargeEnough &&
      faceFitsGuide;

    centeredFrames = isCentered ? centeredFrames + 1 : 0;
    const ready = centeredFrames >= 3;
    faceIsAligned = ready;
    guide.classList.toggle("is_aligned", ready);

    if (!captureInProgress) {
      shutter.disabled = false;
      if (ready) {
        status.textContent = "按下拍照鍵拍照吧！";
      } else {
        status.textContent = "再不看鏡頭拍照，長大看到身分證會後悔的！";
      }
    }
  }

  function updateVictoryGesture(gestureGroups) {
    const isVictory = gestureGroups.some((categories) =>
      categories.some(
        (category) =>
          category.categoryName === "Victory" && category.score >= 0.78,
      ),
    );
    victoryFrames = isVictory ? victoryFrames + 1 : 0;

    if (victoryFrames >= 3 && !autoCaptureStarted && !shutter.disabled) {
      autoCaptureStarted = true;
      shutter.click();
    }
  }

  shutter.addEventListener("click", async () => {
    if (shutter.disabled || captureInProgress) return;
    if (!video.videoWidth) return;
    captureInProgress = true;
    shutter.disabled = true;
    window.dispatchEvent(new Event("character-name-entry"));
    status.textContent = "請看鏡頭";
    countdown.hidden = false;
    for (let number = 3; number > 0; number -= 1) {
      countdown.textContent = String(number);
      await new Promise((resolve) => window.setTimeout(resolve, 1000));
    }

    countdown.textContent = "📸";
    cameraSound.currentTime = 0;
    cameraSound.play().catch((error) => {
      console.error("Failed to play camera shutter sound:", error);
    });
    const zoom =
      Number.parseFloat(
        getComputedStyle(video).getPropertyValue("--camera-zoom"),
      ) || 1;
    const cropSize = Math.min(video.videoWidth, video.videoHeight) / zoom;
    const cropX = (video.videoWidth - cropSize) / 2;
    const cropY = (video.videoHeight - cropSize) / 2;
    canvas.width = 1024;
    canvas.height = 1024;
    const context = canvas.getContext("2d");
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(
      video,
      cropX,
      cropY,
      cropSize,
      cropSize,
      0,
      0,
      canvas.width,
      canvas.height,
    );

    capturedPhoto = true;
    cancelAnimationFrame(detectionFrame);
    faceDetector?.close();
    gestureRecognizer?.close();
    video.hidden = true;
    canvas.hidden = false;
    countdown.hidden = true;
    status.textContent = "拍攝完成";
    nameForm.hidden = false;
    nameInput.focus();
  });

  nameForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const playerName = nameInput.value.trim();
    if (playerName === "黃偉綸") {
      window.alert("這個名字不是你能使用的，請重新輸入！");
      nameInput.focus();
      nameInput.select();
      return;
    }
    if (playerName === "周新婷") {
      window.alert("你觸犯了零食大總統的權威，請重新輸入！");
      nameInput.focus();
      nameInput.select();
      return;
    }
    if (playerName === "張良瑀") {
      window.alert("你在干擾我的生活，請重新輸入！");
      nameInput.focus();
      nameInput.select();
      return;
    }
    if (playerName === "陳湘穎") {
      window.alert("你叉叉，請重新輸入！");
      nameInput.focus();
      nameInput.select();
      return;
    }
    if (playerName === "林昱萱") {
      window.alert("你黑眼豆豆，請重新輸入！");
      nameInput.focus();
      nameInput.select();
      return;
    }
    if (playerName === "聶永真") {
      window.alert("耳耳耳，耳耳耳耳耳！");
      nameInput.focus();
      nameInput.select();
      return;
    }

    try {
      localStorage.setItem("playerName", playerName);
    } catch (error) {
      console.error("Could not save player name:", error);
    }
    if (capturedPhoto) {
      try {
        localStorage.setItem(
          "playerPhoto",
          canvas.toDataURL("image/jpeg", 0.88),
        );
        sessionStorage.setItem("selectedCharacter", "camera");
      } catch (error) {
        console.error("Could not save player photo:", error);
      }
    }
    nameForm.querySelector('button[type="submit"]').disabled = true;
    cameraStream?.getTracks().forEach((track) => track.stop());
    cameraStream = null;

    const soundTimeout = window.setTimeout(continueToNextPage, 2500);
    signInSound.addEventListener(
      "ended",
      () => {
        window.clearTimeout(soundTimeout);
        continueToNextPage();
      },
      { once: true },
    );
    try {
      signInSound.currentTime = 0;
      signInSound.play().catch((error) => {
        console.error("Could not play sign-in audio:", error);
        window.clearTimeout(soundTimeout);
        continueToNextPage();
      });
    } catch (error) {
      console.error("Could not play sign-in audio:", error);
      window.clearTimeout(soundTimeout);
      continueToNextPage();
    }
  });

  window.addEventListener("pagehide", () => {
    cameraStream?.getTracks().forEach((track) => track.stop());
    faceDetector?.close();
    gestureRecognizer?.close();
  });
});
