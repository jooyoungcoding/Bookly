import type { Metadata } from "next";
import { KitBootstrap } from "@/components/landing/KitBootstrap";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bookly: EPUB and PDF reader for desktop and Android",
  description:
    "Read local EPUB and PDF files on warm paper with original PDF view, reflow, highlights, margin notes, and cross-device sync.",
  icons: {
    icon: "/bookly-icon.svg",
  },
  openGraph: {
    type: "website",
    title: "Bookly: EPUB and PDF reader for desktop and Android",
    description:
      "Read local EPUB and PDF files on warm paper with original PDF view, reflow, highlights, margin notes, and cross-device sync.",
    images: ["/share.jpg"],
  },
  twitter: {
    card: "summary_large_image",
  },
};

const BRAND_CSS = `
:root {
  --p-bg: #f5e5cc; --p-surface: #fbf3e6; --p-ink: #1a1612; --p-muted: #6b6357;
  --p-accent: #0072b8; --p-accent-ink: #ffffff; --p-action: #0072b8; --p-action-ink: #ffffff;
  --p-inv-bg: #1a1612; --p-inv-surface: #26221d; --p-inv-ink: #f5e5cc; --p-inv-muted: #998e7e;
  --p-inv-accent: #0072b8; --p-inv-accent-ink: #ffffff; --p-inv-action: #0072b8; --p-inv-action-ink: #ffffff;
  --font-display: "Funnel Display", system-ui, sans-serif;
  --font-text: "Funnel Sans", system-ui, sans-serif;
  --font-mono: "DM Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 400;
  --display-tracking: -0.03em;
  --display-tracking-xl: -0.04em;
  --ly-scale: 0.98;
}
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-type="software"
      data-radius="soft"
      data-ground="sand"
      data-buttons="arrow"
      data-motion=""
    >
      <head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta name="theme-color" content="#f5e5cc" />
        <meta name="site-kind" content="software" />
        <meta name="page-type" content="software" />
        {/* <link rel="canonical" href="https://bookly.example/" /> */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@400..700&family=Funnel+Sans:wght@400..600&family=DM+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="/assets/system.css" />
        <link rel="stylesheet" href="/assets/ui/cards.css" />
        <link rel="stylesheet" href="/assets/motion/motion.css" />
        <link rel="stylesheet" href="/assets/backgrounds/backgrounds.css" />
        <link rel="stylesheet" href="/assets/layout/layout.css" />
        <link rel="stylesheet" href="/assets/icons/icon.css" />
        <link rel="stylesheet" href="/assets/ui/base.css" />
        <link rel="stylesheet" href="/assets/ui/window/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/doc/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/toggles/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/search/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/files/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/notify/fragment.css" />
        <link rel="stylesheet" href="/assets/diagrams/diagram.css" />
        <link rel="stylesheet" href="/assets/moments/liquid-type/moment.css" />
        <style dangerouslySetInnerHTML={{ __html: BRAND_CSS }} />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700);",
          }}
        />
        <script src="/assets/backgrounds/backgrounds.js" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('mo-js');setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500);",
          }}
        />
        <link rel="modulepreload" href="/assets/moments/moments.js" />
        <link rel="modulepreload" href="/assets/moments/lib.js" />
        <link
          rel="modulepreload"
          href="/assets/moments/liquid-type/moment.js"
        />
      </head>
      <body>
        {children}
        <KitBootstrap />
      </body>
    </html>
  );
}
