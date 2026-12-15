'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

const OFFICIAL_PAGE = 'https://gravity-windows.vercel.app/';
const MAX_DOWNLOAD_BYTES = 1024 * 1024 * 1024;

function isAllowedOfficialUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === new URL(OFFICIAL_PAGE).hostname;
  } catch {
    return false;
  }
}

function isAllowedDownloadUrl(value) {
  try {
    const url = new URL(value);
    return isAllowedOfficialUrl(url.href) &&
      url.pathname.toLowerCase().endsWith('.exe');
  } catch {
    return false;
  }
}

function isAllowedDownloadRedirectUrl(value) {
  if (isAllowedDownloadUrl(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname.endsWith('.dl.dropboxusercontent.com') &&
      url.hostname.length > '.dl.dropboxusercontent.com'.length &&
      url.pathname.startsWith('/cd/0/get/');
  } catch {
    return false;
  }
}

async function fetchInstallerResponse(initialUrl, options = {}) {
  let currentUrl = initialUrl;
  const redirectStatuses = new Set([301, 302, 303, 307, 308]);

  for (let redirects = 0; redirects <= 5; redirects += 1) {
    if (redirects === 0 ? !isAllowedDownloadUrl(currentUrl) : !isAllowedDownloadRedirectUrl(currentUrl)) {
      throw new Error('The installer URL is not on the approved official site or Dropbox download CDN.');
    }

    const response = await fetch(currentUrl, {
      ...options,
      redirect: 'manual'
    });

    if (!redirectStatuses.has(response.status)) {
      const finalUrl = response.url || currentUrl;
      if (!isAllowedDownloadRedirectUrl(finalUrl)) {
        await response.body?.cancel().catch(() => {});
        throw new Error('The installer response ended outside the approved official site or Dropbox download CDN.');
      }
      return response;
    }

    const location = response.headers.get('location');
    await response.body?.cancel().catch(() => {});
    if (!location) {
      throw new Error('The installer server returned a redirect without a Location header.');
    }

    const nextUrl = new URL(location, currentUrl).href;
    if (!isAllowedDownloadRedirectUrl(nextUrl)) {
      throw new Error('The installer redirect points outside the approved official site or Dropbox download CDN.');
    }
    currentUrl = nextUrl;
  }

  throw new Error('The installer exceeded the maximum of five redirects.');
}

function extractEmbeddedPageUrl(html, pageUrl = OFFICIAL_PAGE) {
  const match = /<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i.exec(html);
  if (!match) return null;

  const embeddedUrl = new URL(match[1], pageUrl);
  if (!isAllowedOfficialUrl(embeddedUrl.href)) {
    throw new Error('The embedded download page is not on the approved official HTTPS host.');
  }
  return embeddedUrl.href;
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

async function readResponseWithLimit(response) {
  if (!response.body) {
    throw new Error('The download response did not contain a file body.');
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_DOWNLOAD_BYTES) {
        await reader.cancel();
        throw new Error("The download is larger than the installer's 1 GB safety limit.");
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes);
}

async function downloadOfficialApp() {
  const pageResponse = await fetch(OFFICIAL_PAGE, {
    headers: { 'user-agent': 'GRAVITY-AI-npm-installer/1.0.0' },
    signal: AbortSignal.timeout(30000),
    redirect: 'follow'
  });
  if (!pageResponse.ok) {
    throw new Error('Official download page returned HTTP ' + pageResponse.status + '.');
  }
  if (!isAllowedOfficialUrl(pageResponse.url)) {
    throw new Error('The official page redirected away from the approved HTTPS host.');
  }

  const homepageHtml = await pageResponse.text();
  const embeddedPageUrl = extractEmbeddedPageUrl(homepageHtml, pageResponse.url);
  let downloadPageHtml = homepageHtml;
  let downloadPageUrl = pageResponse.url;

  if (embeddedPageUrl) {
    const embeddedResponse = await fetch(embeddedPageUrl, {
      headers: { 'user-agent': 'GRAVITY-AI-npm-installer/1.0.0' },
      signal: AbortSignal.timeout(30000),
      redirect: 'follow'
    });
    if (!embeddedResponse.ok) {
      throw new Error('The embedded official download page returned HTTP ' + embeddedResponse.status + '.');
    }
    if (!isAllowedOfficialUrl(embeddedResponse.url)) {
      throw new Error('The embedded download page redirected away from the approved HTTPS host.');
    }
    downloadPageHtml = await embeddedResponse.text();
    downloadPageUrl = embeddedResponse.url;
  }

  const downloadUrl = extractExecutableUrl(downloadPageHtml, downloadPageUrl);
  const downloadResponse = await fetchInstallerResponse(downloadUrl, {
    headers: {
      'user-agent': 'GRAVITY-AI-npm-installer/1.0.0',
      'accept': 'application/octet-stream'
    },
    signal: AbortSignal.timeout(10 * 60 * 1000)
  });
  if (!downloadResponse.ok) {
    throw new Error('The official download returned HTTP ' + downloadResponse.status + '.');
  }

  const declaredLength = Number(downloadResponse.headers.get('content-length') || 0);
  if (declaredLength > MAX_DOWNLOAD_BYTES) {
    throw new Error("The download is larger than the installer's 1 GB safety limit.");
  }

  const data = await readResponseWithLimit(downloadResponse);
  if (data.length < 2) {
    throw new Error('The downloaded file has an invalid size.');
  }
  if (data[0] !== 0x4d || data[1] !== 0x5a) {
    throw new Error('The website response was not a Windows executable. Nothing was launched.');
  }

  const fileName = path.basename(new URL(downloadUrl).pathname);
  if (!/(?:x64|win64|amd64)/i.test(fileName)) {
    throw new Error('The official download filename does not identify a 64-bit Windows build. Nothing was saved or launched.');
  }

  const target = getInstallPath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  const temp = target + '.download';
  try {
    await fs.writeFile(temp, data, { flag: 'w' });
    await fs.rename(temp, target);
  } catch (error) {
    await fs.rm(temp, { force: true }).catch(() => {});
    throw error;
  }

  return {
    path: target,
    fileName
  };
}
module.exports = {
  OFFICIAL_PAGE,
  extractExecutableUrl,
  isAllowedOfficialUrl,
  isAllowedDownloadUrl,
  isAllowedDownloadRedirectUrl,
  fetchInstallerResponse,
  extractEmbeddedPageUrl,
  getInstallPath,
  isValidWindowsExecutable,
  downloadOfficialApp
};
