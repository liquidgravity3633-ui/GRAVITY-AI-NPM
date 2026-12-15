'use strict';

const { OFFICIAL_PAGE, extractExecutableUrl, isAllowedDownloadUrl } = require('../lib/installer');

function extractTitle(html) {
  const startTag = html.indexOf('<title');
  if (startTag < 0) return 'not found';
  const contentStart = html.indexOf('>', startTag);
  const contentEnd = html.indexOf('</title>', contentStart + 1);
  return contentStart < 0 || contentEnd < 0
    ? 'not found'
    : html.slice(contentStart + 1, contentEnd).trim();
}

function printExeContexts(label, source) {
  let cursor = 0;
  let count = 0;
  while ((cursor = source.toLowerCase().indexOf('.exe', cursor)) !== -1 && count < 10) {
    const start = Math.max(0, cursor - 180);
    const end = Math.min(source.length, cursor + 80);
    console.log(label + ': ' + source.slice(start, end).replace(/\s+/g, ' '));
    cursor += 4;
    count += 1;
  }
  if (count === 0) console.log(label + ': no .exe string found');
}


async function probeInstaller(url) {
  console.log('\n[Release check] Read-only installer header probe');
  try {
    if (!isAllowedDownloadUrl(url)) {
      console.log('RESULT: REFUSED — installer URL is not on the official HTTPS EXE host.');
      return;
    }
    const response = await fetch(url, {
      headers: {
        'user-agent': 'GRAVITY-AI-release-readiness-check/1.0.0',
        range: 'bytes=0-1'
      },
      signal: AbortSignal.timeout(30000),
      redirect: 'follow'
    });
    console.log('Installer probe HTTP status: ' + response.status);
    console.log('Installer final URL: ' + response.url);
    console.log('Installer content type: ' + (response.headers.get('content-type') || 'not provided'));
    console.log('Installer content length: ' + (response.headers.get('content-length') || 'not provided'));
    if (!response.ok || !isAllowedDownloadUrl(response.url)) {
      console.log('RESULT: NOT VERIFIED — download response failed or left the official host.');
      await response.body?.cancel().catch(() => {});
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      console.log('RESULT: NOT VERIFIED — no response body was returned.');
      return;
    }
    const chunks = [];
    let total = 0;
    try {
      while (total < 2) {
        const part = await reader.read();
        if (part.done) break;
        chunks.push(Buffer.from(part.value));
        total += part.value.length;
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    const header = Buffer.concat(chunks, total);
    if (header.length >= 2 && header[0] === 0x4d && header[1] === 0x5a) {
      console.log('RESULT: Installer starts with a Windows MZ executable header. File was not saved or executed.');
    } else {
      console.log('RESULT: NOT VERIFIED — first two bytes are not the Windows MZ header.');
    }
  } catch (error) {
    console.log('RESULT: NOT VERIFIED — installer probe failed: ' + error.message);
  }
}

async function inspectHtml(label, pageUrl, html) {
  console.log(label + ' page title: ' + extractTitle(html));
  const hrefs = [...html.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]);
  console.log(label + ' href count: ' + hrefs.length);
  for (const href of hrefs.slice(0, 25)) console.log('  href: ' + href);
  const scripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  console.log(label + ' script files: ' + scripts.length);
  for (const src of scripts.slice(0, 12)) {
    console.log('  script: ' + src);
    try {
      const scriptUrl = new URL(src, pageUrl);
      if (scriptUrl.protocol !== 'https:' || scriptUrl.hostname !== new URL(OFFICIAL_PAGE).hostname) continue;
      const response = await fetch(scriptUrl, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) continue;
      const js = await response.text();
      printExeContexts(label + ' EXE context in script', js);
      try {
        const url = extractExecutableUrl(js, pageUrl);
        console.log(label + ' RESULT: official-host EXE link found in script: ' + url);
      } catch {}
    } catch {}
  }
  try {
    const url = extractExecutableUrl(html, pageUrl);
    console.log(label + ' RESULT: official-host EXE link found in HTML: ' + url);
    if (label === 'Embedded page') await probeInstaller(url);
  } catch (error) {
    console.log(label + ' RESULT: NOT VERIFIED — ' + error.message);
    printExeContexts(label + ' EXE context in HTML', html);
  }
}

async function checkOfficialDownloadPage() {
  console.log('\n[Release check] Official Windows download page');
  try {
    const response = await fetch(OFFICIAL_PAGE, {
      headers: { 'user-agent': 'GRAVITY-AI-release-readiness-check/1.0.0' },
      signal: AbortSignal.timeout(20000)
    });
    console.log('HTTP status: ' + response.status);
    if (!response.ok) {
      console.log('RESULT: NOT VERIFIED — official page did not return a successful response.');
      return;
    }

    const html = await response.text();
    console.log('Homepage HTML bytes: ' + Buffer.byteLength(html));
    await inspectHtml('Homepage', OFFICIAL_PAGE, html);

    const iframeSrc = html.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1];
    if (!iframeSrc) {
      console.log('Embedded page: no iframe found');
      return;
    }

    const iframeUrl = new URL(iframeSrc, OFFICIAL_PAGE);
    console.log('Embedded page URL: ' + iframeUrl.href);
    if (iframeUrl.protocol !== 'https:' || iframeUrl.hostname !== new URL(OFFICIAL_PAGE).hostname) {
      console.log('Embedded page RESULT: refused because it is not on the official HTTPS host.');
      return;
    }

    const iframeResponse = await fetch(iframeUrl, {
      headers: { 'user-agent': 'GRAVITY-AI-release-readiness-check/1.0.0' },
      signal: AbortSignal.timeout(20000)
    });
    console.log('Embedded page HTTP status: ' + iframeResponse.status);
    if (iframeResponse.ok) {
      const iframeHtml = await iframeResponse.text();
      console.log('Embedded page HTML bytes: ' + Buffer.byteLength(iframeHtml));
      await inspectHtml('Embedded page', iframeUrl.href, iframeHtml);
    }
  } catch (error) {
    console.log('RESULT: NOT VERIFIED — request failed: ' + error.message);
  }
}

async function checkNpmName() {
  console.log('\n[Release check] npm package name: gravity-ai');
  try {
    const response = await fetch('https://registry.npmjs.org/gravity-ai', {
      headers: { accept: 'application/vnd.npm.install-v1+json' },
      signal: AbortSignal.timeout(15000)
    });
    if (response.status === 404) {
      console.log('RESULT: No package metadata currently exists for gravity-ai (potentially available).');
      console.log('This does not prove the name is publishable or owned by the maintainer.');
    } else if (response.ok) {
      const metadata = await response.json();
      console.log('RESULT: NAME IS ALREADY REGISTERED — ' + (metadata.name || 'name unavailable'));
      console.log('Latest version: ' + (metadata['dist-tags']?.latest || 'none published'));
      console.log('Description: ' + (metadata.description || 'none'));
      console.log('Repository: ' + (metadata.repository?.url || 'not listed'));
      console.log('Maintainers: ' + ((metadata.maintainers || []).map((item) => item.username).join(', ') || 'not listed'));
      console.log('Created: ' + (metadata.time?.created || 'not listed'));
      console.log('Published versions: ' + (Object.keys(metadata.versions || {}).length));
    } else {
      console.log('RESULT: NOT VERIFIED — registry returned HTTP ' + response.status + '.');
    }
  } catch (error) {
    console.log('RESULT: NOT VERIFIED — registry request failed: ' + error.message);
  }
}

async function checkCandidateNpmNames() {
  console.log('\n[Release check] Candidate npm package names');
  for (const candidate of ['gravity-ai-nihaal-menon', 'gravity-ai-windows-nihaal', 'gravity-ai-installer-nihaal']) {
    try {
      const candidateResponse = await fetch('https://registry.npmjs.org/' + candidate, {
        headers: { accept: 'application/vnd.npm.install-v1+json' },
        signal: AbortSignal.timeout(10000)
      });
      if (candidateResponse.status === 404) {
        console.log(candidate + ': no package record currently exists (potentially available; not a publishing guarantee).');
      } else if (candidateResponse.ok) {
        console.log(candidate + ': already registered.');
      } else {
        console.log(candidate + ': not verified (HTTP ' + candidateResponse.status + ').');
      }
    } catch (error) {
      console.log(candidate + ': not verified (' + error.message + ').');
    }
  }
}
(async () => {
  await checkOfficialDownloadPage();
  await checkNpmName();
  await checkCandidateNpmNames();
})();
