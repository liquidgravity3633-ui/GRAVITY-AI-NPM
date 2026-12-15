'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

const OFFICIAL_PAGE = 'https://gravity-windows.vercel.app/';
const MAX_DOWNLOAD_BYTES = 1024 * 1024 * 1024;

function isAllowedDownloadUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === new URL(OFFICIAL_PAGE).hostname &&
      url.pathname.toLowerCase().endsWith('.exe');
  } catch {
    return false;
  }
}

function getInstallPath() {
  const base = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return path.join(base, 'Programs', 'GRAVITY AI', 'Gravity-AI.exe');
}

function extractExecutableUrl(html, pageUrl = OFFICIAL_PAGE) {
  const candidates = new Set();
  const patterns = [
    /href\s*=\s*["']([^"'<>]+\.exe(?:\?[^"'<>]*)?)["']/gi,
    /["'](https?:\\?\/\\?\/[^"'<>\s]+\.exe(?:\?[^"'<>]*)?)["']/gi,
    /["'](\/?[^"'<>\s]*\.exe(?:\?[^"'<>]*)?)["']/gi
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const raw = match[1].replace(/\\\//g, '/').replace(/&amp;/g, '&');
      try {
        const url = new URL(raw, pageUrl);
        if (url.protocol === 'https:' && url.hostname === new URL(OFFICIAL_PAGE).hostname && url.pathname.toLowerCase().endsWith('.exe')) {
          candidates.add(url.href);
        }
      } catch {}
    }
  }

  if (candidates.size === 0) {
    throw new Error('No direct .exe download link was found on the official website. The website may have changed; open the official page to download manually.');
  }
  if (candidates.size > 1) {
    const preferred = [...candidates].filter((url) => new URL(url).hostname === new URL(OFFICIAL_PAGE).hostname);
    if (preferred.length === 1) return preferred[0];
    throw new Error('The official website lists multiple EXE downloads and the launcher cannot safely choose one. Please download from the official website manually.');
  }
  return [...candidates][0];
}

async function isValidWindowsExecutable(filePath) {
  const handle = await fs.open(filePath, 'r');
  try {
    const header = Buffer.alloc(2);
    const { bytesRead } = await handle.read(header, 0, 2, 0);
    return bytesRead === 2 && header[0] === 0x4d && header[1] === 0x5a;
  } finally {
    await handle.close();
  }
}

async function downloadOfficialApp() {
  const pageResponse = await fetch(OFFICIAL_PAGE, {
    headers: { 'user-agent': 'GRAVITY-AI-npm-installer/1.0.0' },
    signal: AbortSignal.timeout(30000)
  });
  if (!pageResponse.ok) {
    throw new Error(`Official download page returned HTTP ${pageResponse.status}.`);
  }

  const html = await pageResponse.text();
  const downloadUrl = extractExecutableUrl(html, OFFICIAL_PAGE);
  const response = await fetch(downloadUrl, {
    headers: { 'user-agent': 'GRAVITY-AI-npm-installer/1.0.0' },
    signal: AbortSignal.timeout(10 * 60 * 1000),
    redirect: 'follow'
  });
  if (!response.ok) {
    throw new Error(`The official download returned HTTP ${response.status}.`);
  }
  if (!isAllowedDownloadUrl(response.url)) {
    throw new Error('The download redirected away from the approved official HTTPS EXE URL. Nothing was saved or launched.');
  }

  const declaredLength = Number(response.headers.get('content-length') || 0);
  if (declaredLength > MAX_DOWNLOAD_BYTES) {
    throw new Error('The download is larger than the installer's 1 GB safety limit.');
  }

  const data = Buffer.from(await response.arrayBuffer());
  if (data.length < 2 || data.length > MAX_DOWNLOAD_BYTES) {
    throw new Error('The downloaded file has an invalid size.');
  }
  if (data[0] !== 0x4d || data[1] !== 0x5a) {
    throw new Error('The website response was not a Windows executable. Nothing was launched.');
  }

  const target = getInstallPath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  const temp = target + '.download';
  await fs.writeFile(temp, data, { flag: 'w' });
  await fs.rename(temp, target);

  return {
    path: target,
    fileName: path.basename(new URL(downloadUrl).pathname)
  };
}

module.exports = {
  OFFICIAL_PAGE,
  extractExecutableUrl,
  isAllowedDownloadUrl,
  getInstallPath,
  isValidWindowsExecutable,
  downloadOfficialApp
};
