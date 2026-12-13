"use client";

import { useEffect } from "react";
import { useWasteApp } from "@/context/WasteAppContext";

declare global {
  interface Window {
    OneSignalDeferred?: Array<(OneSignal: {
      init: (config: Record<string, unknown>) => Promise<void>;
      login: (externalId: string) => Promise<void>;
      logout: () => Promise<void>;
      User?: { addTag: (key: string, value: string) => void };
      Notifications?: {
        permission?: boolean;
        requestPermission?: () => Promise<void>;
      };
      Slidedown?: {
        promptPush?: () => Promise<void>;
      };
    }) => void>;
    __oneSignalInitialized?: boolean;
    __oneSignalPrompted?: boolean;
  }
}

export default function OneSignalProvider() {
  const { currentUser, isAuthenticated } = useWasteApp();

  useEffect(() => {
    const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
    if (
      typeof window === "undefined" ||
      !appId ||
      appId.startsWith("your_")
    ) {
      return;
    }

    if (!document.getElementById("onesignal-sdk-script")) {
      const script = document.createElement("script");
      script.id = "onesignal-sdk-script";
      script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
      script.defer = true;
      document.head.appendChild(script);
    }

    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async (OneSignal) => {
      if (!window.__oneSignalInitialized) {
        window.__oneSignalInitialized = true;
        await OneSignal.init({
          appId,
          serviceWorkerPath: "/OneSignalSDKWorker.js",
          notifyButton: { enable: false },
          allowLocalhostAsSecureOrigin: true,
        });
      }

      if (isAuthenticated && currentUser?.id) {
        await OneSignal.login(currentUser.id).catch(() => {});
        OneSignal.User?.addTag("role", currentUser.role);
        if (currentUser.location) {
          OneSignal.User?.addTag("location", currentUser.location);
        }

        // Prompt for browser push permission once per session when signed in
        if (!window.__oneSignalPrompted && !OneSignal.Notifications?.permission) {
          window.__oneSignalPrompted = true;
          if (OneSignal.Notifications?.requestPermission) {
            await OneSignal.Notifications.requestPermission().catch(() => {});
          } else if (OneSignal.Slidedown?.promptPush) {
            await OneSignal.Slidedown.promptPush().catch(() => {});
          }
        }
      } else {
        await OneSignal.logout().catch(() => {});
      }
    });
  }, [currentUser?.id, currentUser?.role, currentUser?.location, isAuthenticated]);

  return null;
}

