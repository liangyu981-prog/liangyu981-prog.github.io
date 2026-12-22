document.addEventListener(
  "click",
  (event) => {
    const homeButton = event.target.closest?.(".certificate_home_button");
    const menuButton = event.target.closest?.(".certificate_menu_button");
    if (!homeButton && !menuButton) return;

    const endingAudioHost = window.parent;
    if (typeof endingAudioHost.stopEndingAudio === "function") {
      endingAudioHost.stopEndingAudio();
    }

    const bgmHost = window.top;
    if (homeButton) {
      if (typeof bgmHost.stopGlobalBgm === "function") {
        bgmHost.stopGlobalBgm();
      } else {
        sessionStorage.removeItem("globalBgmActive");
        sessionStorage.removeItem("globalBgmPosition");
      }
      return;
    }

    sessionStorage.setItem("globalBgmActive", "1");
    sessionStorage.setItem("globalBgmPosition", "0");

    if (typeof bgmHost.startGlobalBgm === "function") {
      bgmHost.startGlobalBgm();
      return;
    }

    const bgm = new bgmHost.Audio("./audio/BGM.mp3");
    bgm.loop = true;
    bgm.volume = 0.5;
    bgm.play().catch((error) => {
      console.error("Failed to play BGM after leaving the ending page:", error);
    });
  },
  true,
);
