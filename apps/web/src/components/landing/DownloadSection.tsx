"use client";

import { useState } from "react";

type PlatformId = "windows" | "linux" | "android";

const RELEASE_VERSION = "v0.1.0";
const RELEASE_BASE_URL = `https://github.com/jooyoungcoding/Bookly/releases/download/${RELEASE_VERSION}`;
const RELEASE_PAGE_URL = `https://github.com/jooyoungcoding/Bookly/releases/tag/${RELEASE_VERSION}`;

interface DownloadAction {
  label: string;
  file: string;
  href: string;
  external?: boolean;
}

interface PlatformInfo {
  id: PlatformId;
  name: string;
  tagline: string;
  version: string;
  requirements: string;
  actions: DownloadAction[];
}

const PLATFORMS: PlatformInfo[] = [
  {
    id: "windows",
    name: "Windows",
    tagline:
      "Lightweight 64-bit desktop installer for Windows 10 and 11 with local library storage.",
    version: RELEASE_VERSION,
    requirements: "Windows 10 / 11 (64-bit)",
    actions: [
      {
        label: "Download Windows EXE",
        file: "Bookly_0.1.0_x64-setup.exe",
        href: `${RELEASE_BASE_URL}/Bookly_0.1.0_x64-setup.exe`,
      },
      {
        label: "Download Windows MSI",
        file: "Bookly_0.1.0_x64_en-US.msi",
        href: `${RELEASE_BASE_URL}/Bookly_0.1.0_x64_en-US.msi`,
      },
    ],
  },
  {
    id: "linux",
    name: "Linux",
    tagline:
      "Portable AppImage, Fedora RPM, and Debian DEB packages for Linux desktops with full offline EPUB and PDF support.",
    version: RELEASE_VERSION,
    requirements: "Ubuntu 22.04+, Fedora, Arch (x86_64)",
    actions: [
      {
        label: "Download AppImage",
        file: "Bookly_0.1.0_amd64.AppImage",
        href: `${RELEASE_BASE_URL}/Bookly_0.1.0_amd64.AppImage`,
      },
      {
        label: "Download Fedora RPM",
        file: "Bookly-0.1.0-1.x86_64.rpm",
        href: `${RELEASE_BASE_URL}/Bookly-0.1.0-1.x86_64.rpm`,
      },
      {
        label: "Download Debian DEB",
        file: "Bookly_0.1.0_amd64.deb",
        href: `${RELEASE_BASE_URL}/Bookly_0.1.0_amd64.deb`,
      },
    ],
  },
  {
    id: "android",
    name: "Android",
    tagline:
      "Read your warm-paper library on phones and tablets with PDF reflow, TOC drawer, and highlights.",
    version: RELEASE_VERSION,
    requirements: "Android 10 (API 29) or later",
    actions: [
      {
        label: "Download Android APK",
        file: "app-universal-release.apk",
        href: `${RELEASE_BASE_URL}/app-universal-release.apk`,
      },
      {
        label: "View GitHub Release",
        file: `Bookly ${RELEASE_VERSION}`,
        href: RELEASE_PAGE_URL,
        external: true,
      },
    ],
  },
];

export function DownloadSection() {
  const [selected, setSelected] = useState<PlatformId>("windows");
  const [notice, setNotice] = useState<string | null>(null);

  const active =
    PLATFORMS.find((platform) => platform.id === selected) ?? PLATFORMS[0];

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
              {active.actions.map((action) => (
                <a
                  key={action.label}
                  href={action.href}
                  target={action.external ? "_blank" : undefined}
                  rel={action.external ? "noreferrer" : undefined}
                  download={action.external ? undefined : action.file}
                  onClick={() =>
                    setNotice(
                      action.external
                        ? `Opening ${action.file}`
                        : `Downloading ${action.file}...`,
                    )
                  }
                  className="btn btn--secondary"
                >
                  {action.label}
                </a>
              ))}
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
                            Bookly {RELEASE_VERSION} ready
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
                        <span className="ui-avatar ui-note__av" data-tone="3">
                          LN
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Linux x86_64
                            <time>AppImage · RPM · DEB</time>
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
