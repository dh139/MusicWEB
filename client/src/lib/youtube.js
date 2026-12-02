let apiPromise = null;

/**
 * Loads the YouTube IFrame Player API exactly once.
 * Playback itself happens in a hidden, off-screen player instance.
 */
export function loadYouTubeAPI() {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("YouTube player timed out")), 15000);

    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previous === "function") previous();
      clearTimeout(timeout);
      resolve(window.YT);
    };

    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => {
      clearTimeout(timeout);
      reject(new Error("Could not load the YouTube player"));
    };
    document.head.appendChild(tag);
  });

  return apiPromise;
}
