document.addEventListener("DOMContentLoaded", async () => {
  const pagePath = location.pathname;
  const shouldPlayEndEating =
    pagePath.endsWith("/0_8_0.html") || pagePath.endsWith("/1_5_1.html");
  const endingAudios = new Set();
  const endingTimers = new Set();
  let endEatingAudio = null;
  const trackEndingAudio = (audio) => {
    endingAudios.add(audio);
    audio.addEventListener("ended", () => endingAudios.delete(audio), {
      once: true,
    });
    return audio;
  };
  const scheduleEndingAudio = (callback, delay) => {
    const timer = window.setTimeout(() => {
      endingTimers.delete(timer);
      callback();
    }, delay);
    endingTimers.add(timer);
    return timer;
  };
  const playTrackedAudio = (source) => {
    const audio = trackEndingAudio(new Audio(source));
    audio.play().catch((error) => {
      console.error(`Failed to play ${source}:`, error);
    });
    return audio;
  };
  const stopEndingAudio = () => {
    endingTimers.forEach((timer) => window.clearTimeout(timer));
    endingTimers.clear();
    if (endEatingAudio) {
      endEatingAudio.pause();
      endEatingAudio.currentTime = 0;
      endEatingAudio = null;
    }
    endingAudios.forEach((audio) => {
      audio.pause();
      audio.currentTime = 0;
    });
    endingAudios.clear();
  };
  window.stopEndingAudio = stopEndingAudio;

  if (shouldPlayEndEating) {
    const playMoo = () => {
      playTrackedAudio("./audio/ＭＯＯ.mp3");
    };
    if (pagePath.endsWith("/1_5_1.html")) {
      scheduleEndingAudio(playMoo, 3000);
      scheduleEndingAudio(() => playTrackedAudio("./audio/slurp.mp3"), 22000);
      scheduleEndingAudio(() => playTrackedAudio("./audio/vomit.mp3"), 25000);
    }

    const playEndEating = () => {
      if (pagePath.endsWith("/0_8_0.html")) {
        window.dispatchEvent(new Event("global-bgm-stop"));
      }
      if (pagePath.endsWith("/1_5_1.html")) {
        playTrackedAudio("./audio/spotlight.mp3");
        scheduleEndingAudio(playMoo, 300);
        scheduleEndingAudio(() => {
          window.dispatchEvent(new Event("global-bgm-stop"));
          endEatingAudio = playTrackedAudio("./audio/end_eating.mp3");
        }, 1000);
        return;
      }
      endEatingAudio = trackEndingAudio(new Audio("./audio/end_eating.mp3"));
      endEatingAudio
        .play()
        .then(() => {
          if (!pagePath.endsWith("/0_8_0.html") || endEatingAudio.paused)
            return;
          scheduleEndingAudio(() => {
            endEatingAudio.pause();
            playTrackedAudio("./audio/desk_slap.mp3");
            playTrackedAudio("./audio/desk_slap_2.wav");
            scheduleEndingAudio(() => {
              endEatingAudio.play().catch((error) => {
                console.error("Failed to resume ending audio:", error);
              });
            }, 1500);
          }, 9300);
        })
        .catch((error) => {
          console.error("Failed to play ending audio:", error);
        });
    };

    if (pagePath.endsWith("/1_5_1.html")) {
      scheduleEndingAudio(playEndEating, 6500);
    } else {
      playEndEating();
    }
  }

  const feedbackPage = preloadFeedbackPage();
  const animation = document.querySelector(".end_animation");
  const animationUrl =
    animation?.getAttribute("src") || "./img/end_animation_once.gif?v=4";

  const [cycleDuration] = await Promise.all([
    measureGifDuration(animationUrl),
    animation?.decode?.().catch(() => null),
  ]);

  window.setTimeout(async () => {
    const canShowPreloadedPage = await feedbackPage.ready;
    if (!canShowPreloadedPage) {
      window.location.href = "./0_8_1.html";
      return;
    }

    feedbackPage.frame.inert = false;
    feedbackPage.frame.setAttribute("aria-hidden", "false");
    feedbackPage.frame.classList.add("is_active");
    feedbackPage.frame.contentDocument.documentElement.classList.remove(
      "preload-transition",
    );
    document.querySelector(".game_stage")?.setAttribute("hidden", "");
    window.history.replaceState(null, "", "./0_8_1.html");
    document.title = feedbackPage.frame.contentDocument.title;
  }, cycleDuration);
});

async function measureGifDuration(source) {
  try {
    const response = await fetch(source);
    if (!response.ok) throw new Error("Could not load ending animation");
    const bytes = new Uint8Array(await response.arrayBuffer());
    let duration = 0;
    for (let index = 0; index + 7 < bytes.length; index += 1) {
      if (
        bytes[index] === 0x21 &&
        bytes[index + 1] === 0xf9 &&
        bytes[index + 2] === 0x04
      ) {
        duration += (bytes[index + 4] | (bytes[index + 5] << 8)) * 10;
        index += 7;
      }
    }
    return duration > 0 ? duration : 12410;
  } catch {
    return 12410;
  }
}

function preloadFeedbackPage() {
  const frame = document.createElement("iframe");
  frame.className = "feedback_transition_frame";
  frame.title = "成果回饋單";
  frame.setAttribute("aria-hidden", "true");
  frame.inert = true;

  const ready = new Promise((resolve) => {
    const timeout = window.setTimeout(() => resolve(false), 10000);
    frame.addEventListener(
      "load",
      async () => {
        try {
          const innerDocument = frame.contentDocument;
          if (innerDocument.documentElement.dataset.feedbackReady !== "true") {
            await new Promise((feedbackReady) => {
              innerDocument.defaultView.addEventListener(
                "feedback-ready",
                feedbackReady,
                { once: true },
              );
            });
          }
          await Promise.all(
            Array.from(innerDocument.images, (image) =>
              image.decode?.().catch(() => null),
            ),
          );
          await innerDocument.fonts?.ready;
          window.clearTimeout(timeout);
          resolve(true);
        } catch {
          window.clearTimeout(timeout);
          resolve(false);
        }
      },
      { once: true },
    );
    frame.addEventListener(
      "error",
      () => {
        window.clearTimeout(timeout);
        resolve(false);
      },
      { once: true },
    );
  });

  frame.src = "./0_8_1.html?preload-transition=1";
  document.body.appendChild(frame);
  return { frame, ready };
}
