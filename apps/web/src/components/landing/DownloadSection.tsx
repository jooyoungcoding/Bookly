"use client";

import { useState } from "react";

type PlatformId = "windows" | "linux" | "android";

interface PlatformInfo {
  id: PlatformId;
  name: string;
  tagline: string;
  version: string;
  requirements: string;
  primaryLabel: string;
  primaryFile: string;
  secondaryLabel: string;
  secondaryFile: string;
}

const PLATFORMS: PlatformInfo[] = [
  {
    id: "windows",
    name: "Windows",
    tagline:
      "Lightweight 64-bit desktop installer for Windows 10 and 11 with local library storage.",
    version: "v1.0.0",
    requirements: "Windows 10 / 11 (64-bit)",
    primaryLabel: "Download Windows EXE",
    primaryFile: "Bookly-Setup-1.0.0-x64.exe",
    secondaryLabel: "Download Windows MSI",
    secondaryFile: "Bookly-1.0.0-x64.msi",
  },
  {
    id: "linux",
    name: "Linux",
    tagline:
      "Portable AppImage and Debian package for Linux desktops with full offline EPUB and PDF support.",
    version: "v1.0.0",
    requirements: "Ubuntu 22.04+, Fedora, Arch (x86_64)",
    primaryLabel: "Download AppImage",
    primaryFile: "Bookly-1.0.0-x86_64.AppImage",
    secondaryLabel: "Download Debian DEB",
    secondaryFile: "bookly_1.0.0_amd64.deb",
  },
  {
    id: "android",
    name: "Android",
    tagline:
      "Read your warm-paper library on phones and tablets with PDF reflow and synced bookmarks.",
    version: "v1.0.0",
    requirements: "Android 10 (API 29) or later",
    primaryLabel: "Download Android APK",
    primaryFile: "Bookly-1.0.0-universal.apk",
    secondaryLabel: "Check Google Play status",
    secondaryFile: "Google Play Store (coming soon)",
  },
];

export function DownloadSection() {
  const [selected, setSelected] = useState<PlatformId>("windows");
  const [notice, setNotice] = useState<string | null>(null);

  const active =
    PLATFORMS.find((platform) => platform.id === selected) ?? PLATFORMS[0];

  const handleDownloadClick = (fileLabel: string) => {
    setNotice(`Selected build: ${fileLabel}`);
  };

  return (
    <section className="section" id="download" aria-labelledby="download-h">
      <div className="wrap">
        <div
          className="section-head"
          data-moment="liquid-type"
          data-moment-opts='{"strength": 0.9}'
          suppressHydrationWarning
        >
          <h2 id="download-h" className="mo-lt__type">
            Read on three platforms
          </h2>
          <p>
            Install Bookly on Windows, Linux, or Android. Free local reading
            works offline from day one.
          </p>
        </div>

        <div className="grid">
          <div
            id="download-panel"
            aria-live="polite"
            className="span-5 stack-4"
          >
            <h3 className="t-card">Bookly for {active.name}</h3>
            <p className="dl-meta">
              {active.version} · {active.requirements}
            </p>
            <p>{active.tagline}</p>

            <div
              className="dl-tabs"
              role="group"
              aria-label="Choose your platform"
            >
              {PLATFORMS.map((platform) => {
                const isActive = platform.id === selected;
                return (
                  <button
                    key={platform.id}
                    id={`tab-${platform.id}`}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setSelected(platform.id);
                      setNotice(null);
                    }}
                    className="dl-tab"
                  >
                    {platform.name}
                  </button>
                );
              })}
            </div>

            <div className="dl-actions">
              <button
                type="button"
                onClick={() => handleDownloadClick(active.primaryFile)}
                className="btn btn--secondary"
              >
                {active.primaryLabel}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadClick(active.secondaryFile)}
                className="btn btn--secondary"
              >
                {active.secondaryLabel}
              </button>
            </div>

            {notice && (
              <div className="dl-notice" role="status">
                <span>{notice}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="link"
                  style={{
                    background: "none",
                    border: 0,
                    cursor: "pointer",
                    padding: 0,
                    minHeight: "44px",
                  }}
                >
                  Close
                </button>
              </div>
            )}
          </div>

          <div className="span-6 start-7">
            <div className="panel" data-visual="">
              <div className="stage stage--fade-b">
                <div
                  className="at-rise fit"
                  style={
                    {
                      "--fit-max": "400px",
                      "--ax": "max(24px, 50% - 200px)",
                      "--ay": "36px",
                      "--ay-sm": "16px",
                    } as React.CSSProperties
                  }
                >
                  <div className="ui ui-notify" data-ui="notify">
                    <ul className="ui-notify__list" data-notify-list="">
                      <li className="ui-note">
                        <span
                          className="ui-agent ui-note__av"
                          aria-hidden="true"
                        />
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Bookly v1.0.0 ready
                            <time>Windows</time>
                          </span>
                          <span className="ui-note__body">
                            64-bit desktop installers for Windows 10 &amp; 11
                          </span>
                        </span>
                        <span className="ui-btn ui-btn--sm ui-note__btn">
                          EXE
                        </span>
                      </li>
                      <li className="ui-note">
                        <span
                          className="ui-avatar ui-note__av"
                          data-tone="3"
                        >
                          LN
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Linux x86_64
                            <time>AppImage · DEB</time>
                          </span>
                          <span className="ui-note__body">
                            Offline library with warm paper default
                          </span>
                        </span>
                      </li>
                      <li className="ui-note">
                        <span className="ui-note__ico">
                          <svg className="ui-icon" viewBox="0 0 16 16">
                            <path d="m3.5 8.4 2.8 2.8 6.2-6.4" />
                          </svg>
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Android 10+
                            <time>APK</time>
                          </span>
                          <span className="ui-note__body">
                            Universal APK with PDF reflow and TOC drawer
                          </span>
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
