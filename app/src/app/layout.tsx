import type { Metadata, Viewport } from "next";
import { config } from "@/config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: {
    default: config.produktName,
    template: `%s · ${config.produktName}`,
  },
  description: "Handwerker-Anfragen in unter 60 Sekunden – ohne Registrierung, ohne Passwort.",
  applicationName: config.produktName,
  appleWebApp: {
    capable: true,
    title: config.produktName,
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d4ed8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
