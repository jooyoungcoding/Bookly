import { NextResponse } from "next/server";

const RELEASE_VERSION = "v0.1.0";
const RELEASE_BASE_URL = `https://github.com/jooyoungcoding/Bookly/releases/download/${RELEASE_VERSION}`;

const TARGET_FILES: Record<string, string> = {
  "windows-exe": "Bookly_0.1.0_x64-setup.exe",
  "windows-msi": "Bookly_0.1.0_x64_en-US.msi",
  "linux-appimage": "Bookly_0.1.0_amd64.AppImage",
  "linux-rpm": "Bookly-0.1.0-1.x86_64.rpm",
  "linux-deb": "Bookly_0.1.0_amd64.deb",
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
    // Resolve GitHub's 302 redirect server-side so mobile browsers (especially Android)
    // download directly from the CDN asset URL and never open the GitHub app/page.
    const res = await fetch(githubDownloadUrl, {
      method: "HEAD",
      redirect: "manual",
      headers: {
        "User-Agent": "Bookly-Web-Downloader/1.0",
      },
    });

    const cdnUrl = res.headers.get("location");
    if (cdnUrl) {
      return NextResponse.redirect(cdnUrl, {
        status: 302,
        headers: {
          "Cache-Control": "no-store",
        },
      });
    }
  } catch {
    // Fall back to direct release asset URL if server-side redirect lookup fails
  }

  return NextResponse.redirect(githubDownloadUrl, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
