document.addEventListener("DOMContentLoaded", async () => {
  const pagePath = location.pathname;
  const shouldPlayEndEating =
    pagePath.endsWith("/0_8_0.html") || pagePath.endsWith("/1_5_1.html");

  if (shouldPlayEndEating) {
    const playMoo = () => {
      const mooAudio = new Audio("./audio/ＭＯＯ.mp3");
      mooAudio.play().catch((error) => {
        console.error("Failed to play moo audio:", error);
      });
    };
    if (pagePath.endsWith("/1_5_1.html")) {
      window.setTimeout(playMoo, 3000);
      window.setTimeout(() => {
        const slurpAudio = new Audio("./audio/slurp.mp3");
        slurpAudio.play().catch((error) => {
          console.error("Failed to play slurp audio:", error);
        });
      }, 22000);
      window.setTimeout(() => {
        const vomitAudio = new Audio("./audio/vomit.mp3");
        vomitAudio.play().catch((error) => {
          console.error("Failed to play vomit audio:", error);
        });
      }, 25000);
    }

    const playEndEating = () => {
      if (pagePath.endsWith("/0_8_0.html")) {
        window.dispatchEvent(new Event("global-bgm-stop"));
      }
      if (pagePath.endsWith("/1_5_1.html")) {
        const spotlightAudio = new Audio("./audio/spotlight.mp3");
        const endEatingAudio = new Audio("./audio/end_eating.mp3");
        spotlightAudio.play().catch((error) => {
          console.error("Failed to play spotlight audio:", error);
        });
        window.setTimeout(playMoo, 300);
        window.setTimeout(() => {
          endEatingAudio.play().catch((error) => {
            console.error("Failed to play ending audio:", error);
          });
        }, 1000);
        return;
      }
      const endEatingAudio = new Audio("./audio/end_eating.mp3");
      endEatingAudio
        .play()
        .then(() => {
          if (!pagePath.endsWith("/0_8_0.html")) return;
          window.setTimeout(() => {
            endEatingAudio.pause();
            const deskSlapAudio = new Audio("./audio/desk_slap.mp3");
            deskSlapAudio.play().catch((error) => {
              console.error("Failed to play desk slap audio:", error);
            });
            const deskSlap2Audio = new Audio("./audio/desk_slap_2.wav");
            deskSlap2Audio.play().catch((error) => {
              console.error("Failed to play second desk slap audio:", error);
            });
            window.setTimeout(() => {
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
      window.setTimeout(playEndEating, 6500);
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
