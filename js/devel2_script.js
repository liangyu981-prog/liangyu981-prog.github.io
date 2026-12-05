// 開頭結尾的設置
const mouseBtn = document.getElementById("mouseBtn");
const cameraBtn = document.querySelector(".camera_button");
const nextBtn = document.getElementById("nextBtn");
const endingPopup = document.querySelector(".popend");
const endingPopupOverlay = document.getElementById("endingPopupOverlay");
if (endingPopup && endingPopupOverlay) {
  const accuracyParam = new URLSearchParams(window.location.search).get("accuracy");
  const queryAccuracy = accuracyParam === null ? NaN : Number(accuracyParam);
  const savedAccuracy = Number(localStorage.getItem("level2Accuracy"));
  const accuracy = Number.isFinite(queryAccuracy)
    ? queryAccuracy
    : Number.isFinite(savedAccuracy)
      ? savedAccuracy
      : 0;
  const result = accuracy <= 30 ? "bad" : accuracy <= 60 ? "normal" : "good";
  endingPopup.style.backgroundImage = `url("./img/8_end_popupwindow_${result}.png")`;
  endingPopupOverlay.src = `./img/small_${result}_endpop.GIF`;
}
const introPages = Array.from(document.querySelectorAll(".game_intro_page"));
const introPrev = document.getElementById("gameIntroPrev");
const introNext = document.getElementById("gameIntroNext");
const introOverlay = document.getElementById("gameIntroOverlay");
const introConfirm = document.getElementById("gameIntroConfirm");
let selectedGameDestination = "";
let introPageIndex = 0;
const showIntroPage = (index) => {
  introPageIndex = (index + introPages.length) % introPages.length;
  introPages.forEach((page, pageIndex) => {
    page.hidden = pageIndex !== introPageIndex;
  });
};
const openGameIntro = (destination) => {
  selectedGameDestination = destination;
  showIntroPage(0);
  const startPopup = document.querySelector(".popinfor2");
  if (startPopup) startPopup.hidden = true;
  introOverlay.hidden = false;
  introConfirm.focus();
};
if (
  introPages.length &&
  introPrev &&
  introNext &&
  introOverlay &&
  introConfirm
) {
  introPrev.addEventListener("click", () => showIntroPage(introPageIndex - 1));
  introNext.addEventListener("click", () => showIntroPage(introPageIndex + 1));
  introConfirm.addEventListener("click", () => {
    if (selectedGameDestination) {
      window.location.href = selectedGameDestination;
    }
  });
  document.addEventListener("keydown", (event) => {
    if (introOverlay.hidden) return;
    if (event.key === "ArrowLeft") showIntroPage(introPageIndex - 1);
    if (event.key === "ArrowRight") showIntroPage(introPageIndex + 1);
  });
  introConfirm.addEventListener("pointerdown", () =>
    introConfirm.classList.add("is-active"),
  );
  ["pointerup", "pointercancel", "pointerleave", "blur"].forEach(
    (eventName) => {
      introConfirm.addEventListener(eventName, () =>
        introConfirm.classList.remove("is-active"),
      );
    },
  );
}
if (mouseBtn) {
  mouseBtn.addEventListener("click", (e) => {
    e.preventDefault();
    openGameIntro("./1_3_1_1.html");
  });
}
if (cameraBtn) {
  cameraBtn.addEventListener("click", (e) => {
    e.preventDefault();
    openGameIntro("./1_3_1_2.html");
  });
}
// 加下一頁的自己改
if (nextBtn) {
  nextBtn.addEventListener("click", (e) => {
    // 保留按鈕按下狀態的視覺回饋後，再前往 Level 2 開場。
    e.preventDefault();
    setTimeout(() => {
      window.location.href = "1_4.html";
    }, 200);
  });
}
// 接下一頁的自己改
