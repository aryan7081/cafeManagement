const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

export function getGoogleClientId(): string {
  let v = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
  // Common typo: NEXT_PUBLIC_GOOGLE_CLIENT_ID=GOOGLE_OAUTH_CLIENT_ID=xxxx.apps.googleusercontent.com
  if (v.includes(".apps.googleusercontent.com") && v.includes("=")) {
    v = v.slice(v.lastIndexOf("=") + 1).trim();
  }
  return v;
}

export type CredentialResponse = { credential: string; select_by?: string };

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (resp: CredentialResponse) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: string;
              theme?: string;
              size?: string;
              text?: string;
              width?: string | number;
              locale?: string;
            },
          ) => void;
          prompt: (
            momentListener?: (n: {
              isNotDisplayed: () => boolean;
              isSkippedMoment: () => boolean;
              isDismissedMoment: () => boolean;
            }) => void,
          ) => void;
          cancel?: () => void;
        };
      };
    };
  }
}

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Sign-In requires a browser."));
  }
  if (window.google?.accounts?.id) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SCRIPT_SRC}"]`,
    );
    if (existing) {
      const done = () =>
        window.google?.accounts?.id ? resolve() : reject(new Error("Google GSI unavailable"));
      if (existing.dataset.loaded === "1") {
        done();
        return;
      }
      existing.addEventListener("load", () => {
        existing.dataset.loaded = "1";
        done();
      });
      existing.addEventListener(
        "error",
        () => reject(new Error("Could not load Google Sign-In")),
        { once: true },
      );
      return;
    }
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => {
      s.dataset.loaded = "1";
      if (window.google?.accounts?.id) resolve();
      else reject(new Error("Google GSI unavailable"));
    };
    s.onerror = () => reject(new Error("Could not load Google Sign-In"));
    document.head.appendChild(s);
  });
}
