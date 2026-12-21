import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "TshedzaFx",
    short_name: "TshedzaFx",
    description:
      "TshedzaFx private trading workspace for trading journals, market analysis, charts, position sizing, trading alerts and Mangoe LSD strategy analysis.",

    start_url: "/workspace",
    scope: "/",

    display: "standalone",
    orientation: "any",

    background_color: "#090D14",
    theme_color: "#090D14",

    lang: "en",
    dir: "ltr",

    categories: [
      "finance",
      "business",
      "productivity"
    ],

    prefer_related_applications: false,

    icons: [
      {
        src: "/launchericon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/launchericon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/tshedzafx-logo.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],

    shortcuts: [
      {
        name: "Trading Dashboard",
        short_name: "Dashboard",
        description: "Open your trading dashboard",
        url: "/workspace",
        icons: [
          {
            src: "/launchericon-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Trading Journal",
        short_name: "Journal",
        description: "Open your trading journal",
        url: "/workspace/journal",
        icons: [
          {
            src: "/launchericon-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Signal Scanner",
        short_name: "Scanner",
        description: "Open your Mangoe LSD signal scanner",
        url: "/workspace/signal-scanner",
        icons: [
          {
            src: "/launchericon-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Trading Charts",
        short_name: "Charts",
        description: "Open your trading charts",
        url: "/workspace/charts",
        icons: [
          {
            src: "/launchericon-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
    ],
  };
}
