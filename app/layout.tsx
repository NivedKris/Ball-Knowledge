import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Press_Start_2P, VT323 } from "next/font/google";
import { ClientOnly } from "@/components/ClientOnly";
import { Header } from "@/components/Header";
import { Pwa } from "@/components/Pwa";
import { Splash } from "@/components/Splash";
import { SplashDone } from "@/components/SplashDone";
import { Stadium } from "@/components/Stadium";
import { VideoBackground } from "@/components/VideoBackground";
import { APP_NAME, SITE_URL, TAGLINE } from "@/config";
import "./globals.css";

const mono = JetBrains_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], variable: "--font-jetbrains" });
const vt323 = VT323({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-vt323" });
const pixel = Press_Start_2P({ subsets: ["latin"], weight: "400", variable: "--font-press-start" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: TAGLINE,
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0B0F0C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Runs before first paint: applies saved theme, CRT and motion settings so the
 * page never flashes the wrong theme. Keep in sync with src/lib/settings.ts.
 */
const PREPAINT = `try{var s=(JSON.parse(localStorage.getItem("bk-settings")||"{}").state)||{};var d=document.documentElement;d.dataset.theme=s.theme==="light"?"light":"dark";d.dataset.crt=s.crt?"1":"0";d.dataset.motion=s.motion||"system";d.dataset.bg=s.background||"video";if(s.theme==="light"){var m=document.querySelector('meta[name="theme-color"]');if(m)m.content="#F3F1E7"}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-bg="video"
      suppressHydrationWarning
      className={`${mono.variable} ${vt323.variable} ${pixel.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <Splash />
        <ClientOnly>
          <SplashDone />
          <Pwa />
          <VideoBackground />
          <Stadium />
        </ClientOnly>
        <Header />
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col">{children}</main>
      </body>
    </html>
  );
}
