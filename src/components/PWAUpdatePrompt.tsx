import { useRegisterSW } from "virtual:pwa-register/react";
import { toast } from "sonner";
import { useEffect, useRef } from "react";

const TOAST_ID = "pwa-update-toast";
const SESSION_KEY = "pwa-update-prompted";

const PWAUpdatePrompt = () => {
  const prompted = useRef(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      // Check for updates every 60 minutes
      if (registration) {
        setInterval(() => {
          registration.update();
        }, 60 * 60 * 1000);
      }
    },
  });

  useEffect(() => {
    if (!needRefresh) return;
    // Only prompt once per browser session to avoid repeat toasts
    if (prompted.current) return;
    if (sessionStorage.getItem(SESSION_KEY) === "1") {
      // Already prompted this session — clear the flag silently
      setNeedRefresh(false);
      return;
    }

    prompted.current = true;
    sessionStorage.setItem(SESSION_KEY, "1");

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
