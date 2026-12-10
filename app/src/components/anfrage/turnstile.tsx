"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

/**
 * Cloudflare Turnstile (Spam-Schutz ohne Bilderrätsel). Ist kein Site-Key
 * gesetzt (lokale Entwicklung), wird nichts angezeigt.
 */

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SKRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let skriptLaden: Promise<void> | null = null;

function ladeSkript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!skriptLaden) {
    skriptLaden = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SKRIPT_URL;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        skriptLaden = null;
        reject(new Error("Turnstile konnte nicht geladen werden"));
      };
      document.head.appendChild(s);
    });
  }
  return skriptLaden;
}

export type TurnstileHandle = { zuruecksetzen: () => void };

export const Turnstile = forwardRef<TurnstileHandle, { onToken: (token: string | undefined) => void }>(
  function Turnstile({ onToken }, ref) {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    const container = useRef<HTMLDivElement>(null);
    const widgetId = useRef<string | null>(null);
    const onTokenRef = useRef(onToken);

    useEffect(() => {
      onTokenRef.current = onToken;
    }, [onToken]);

    useImperativeHandle(ref, () => ({
      zuruecksetzen() {
        if (widgetId.current && window.turnstile) {
          window.turnstile.reset(widgetId.current);
          onTokenRef.current(undefined);
        }
      },
    }));

    useEffect(() => {
      if (!siteKey || !container.current) return;
      let abgebrochen = false;
      ladeSkript()
        .then(() => {
          if (abgebrochen || !container.current || !window.turnstile) return;
          widgetId.current = window.turnstile.render(container.current, {
            sitekey: siteKey,
            language: "de",
            size: "flexible",
            callback: (t: string) => onTokenRef.current(t),
            "expired-callback": () => onTokenRef.current(undefined),
            "error-callback": () => onTokenRef.current(undefined),
          });
        })
        .catch((e) => console.warn(e));
      return () => {
        abgebrochen = true;
        if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
        widgetId.current = null;
      };
    }, [siteKey]);

    if (!siteKey) return null;
    return <div ref={container} className="min-h-[65px]" />;
  },
);
