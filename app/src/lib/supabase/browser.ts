"use client";

import { createBrowserClient } from "@supabase/ssr";

/** Browser-Client mit öffentlichem Schlüssel (ohne Tabellenrechte für anonyme Nutzer). */
export function browserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
