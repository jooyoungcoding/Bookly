"use client";

import { useEffect } from "react";

export function KitBootstrap() {
  useEffect(() => {
    const scripts = [
      "/assets/system.js",
      "/assets/motion/motion.js",
      "/assets/layout/layout.js",
      "/assets/diagrams/mount.js",
    ];
    for (const src of scripts) {
      if (document.querySelector(`script[data-kit="${src}"]`)) continue;
      const el = document.createElement("script");
      el.type = "module";
      el.src = src;
      el.dataset.kit = src;
      document.body.appendChild(el);
    }
  }, []);

  return null;
}
