import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SuppSync — Supplement & Protocol Tracker",
    short_name: "SuppSync",
    description:
      "Track daily supplements, dosing schedules, 28-day adherence consistency, and lab markers in one place.",
    start_url: "/",
    display: "standalone",
    background_color: "#ECE6DC",
    theme_color: "#7E9172",
    icons: [
      {
        src: "/assets/suppsync-app-icon.png",
        sizes: "2000x2000",
        type: "image/png",
      },
    ],
  };
}
