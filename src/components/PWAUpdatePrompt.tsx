import { useRegisterSW } from "virtual:pwa-register/react";
import { toast } from "sonner";
import { useEffect, useRef } from "react";

const TOAST_ID = "pwa-update-toast";
// Key the per-session gate by SW version so each new build re-prompts even
// if the user dismissed a previous one in the same standalone session
// (Android WebAPK sessions persist across resumes).
const SESSION_KEY_PREFIX = "pwa-update-prompted:";

const PWAUpdatePrompt = () => {
  const prompted = useRef<string | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;
      // Periodic check (desktop / long-lived sessions)
      setInterval(() => {
        registration.update().catch(() => {});
      }, 60 * 60 * 1000);
    },
  });

  // Android Chrome WebAPKs only revalidate sw.js on hard navigation, and
  // resuming from the launcher is NOT a navigation. Force an update check
  // every time the app comes back to the foreground so Samsung/Android
  // users get the same prompt cadence as iOS.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        registrationRef.current?.update().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    if (!needRefresh) return;

    // Identify this waiting SW so each new build re-prompts even within a
    // long-lived standalone session.
    const waiting = registrationRef.current?.waiting;
    const swKey =
      (waiting && (waiting.scriptURL + "|" + (waiting as any).state)) ||
      String(Date.now());
    const sessionKey = SESSION_KEY_PREFIX + swKey;

    if (prompted.current === swKey) return;
    if (sessionStorage.getItem(sessionKey) === "1") {
      setNeedRefresh(false);
      return;
    }

    prompted.current = swKey;
    sessionStorage.setItem(sessionKey, "1");

    toast("New version available!", {
      id: TOAST_ID,
      description: "Tap to update to the latest version of Nomad Quran.",
      duration: Infinity,
      action: {
        label: "Update",
        onClick: () => {
          toast.dismiss(TOAST_ID);
          setNeedRefresh(false);
          updateServiceWorker(true);
        },
      },
      onDismiss: () => setNeedRefresh(false),
      onAutoClose: () => setNeedRefresh(false),
    });
  }, [needRefresh, setNeedRefresh, updateServiceWorker]);

  return null;
};

export default PWAUpdatePrompt;
