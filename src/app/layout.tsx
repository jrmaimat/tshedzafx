import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Mono, Outfit } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const plex = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: "TshedzaFx",

  title: {
    default: "TshedzaFx",
    template: "%s · TshedzaFx",
  },

  description:
    "TshedzaFx is a private professional trading workspace for trading journals, market analysis, TradingView charts, position sizing, Mangoe LSD strategy analysis, signal scanning and trading alerts.",

  manifest: "/manifest.webmanifest",

  icons: {
    icon: [
      {
        url: "/32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: "/launchericon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/launchericon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],

    shortcut: "/32.png",

    apple: [
      {
        url: "/180.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },

  appleWebApp: {
    capable: true,
    title: "TshedzaFx",
    statusBarStyle: "black-translucent",
  },

  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },

  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      "max-image-preview": "none",
      "max-snippet": 0,
      "max-video-preview": 0,
    },
  },

  other: {
    "mobile-web-app-capable": "yes",
    "application-tile-color": "#090D14",
    "msapplication-TileColor": "#090D14",
    "msapplication-TileImage": "/launchericon-192x192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090D14",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${fraunces.variable} ${plex.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
