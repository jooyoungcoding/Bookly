import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const RELEASE_VERSION = "v0.1.1";
const RELEASE_BASE_URL = `https://github.com/jooyoungcoding/Bookly/releases/download/${RELEASE_VERSION}`;

const TARGET_FILES: Record<string, string> = {
  "windows-exe": "Bookly_0.1.1_x64-setup.exe",
  "windows-msi": "Bookly_0.1.1_x64_en-US.msi",
  "linux-appimage": "Bookly_0.1.1_amd64.AppImage",
  "linux-rpm": "Bookly-0.1.1-1.x86_64.rpm",
  "linux-deb": "Bookly_0.1.1_amd64.deb",
  "android-apk": "app-universal-release.apk",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ target: string }> }
) {
  const { target } = await context.params;
  const filename = TARGET_FILES[target];

  if (!filename) {
    return NextResponse.json({ error: "Download not found" }, { status: 404 });
  }

  const githubDownloadUrl = `${RELEASE_BASE_URL}/${filename}`;

  try {
    // Resolve GitHub's 302 redirect server-side without caching the expiring signed URL
    // so mobile browsers download directly from the CDN and never open GitHub.
    const res = await fetch(githubDownloadUrl, {
      method: "HEAD",
      redirect: "manual",
      cache: "no-store",
      headers: {
        "User-Agent": "Bookly-Web-Downloader/1.0",
      },
    });

    const cdnUrl = res.headers.get("location");
    if (cdnUrl) {
      return NextResponse.redirect(cdnUrl, {
        status: 302,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      });
    }
  } catch {
    // Fall back to direct release asset URL if server-side redirect lookup fails
  }

  return NextResponse.redirect(githubDownloadUrl, {
    status: 302,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
