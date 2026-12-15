'use strict';

const { OFFICIAL_PAGE, extractExecutableUrl } = require('../lib/installer');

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
    console.log('HTML bytes: ' + Buffer.byteLength(html));
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
    console.log('Page title: ' + (title || 'not found'));
    const scriptSources = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
    console.log('Script files: ' + scriptSources.length);
    for (const src of scriptSources.slice(0, 8)) console.log('  script: ' + src);
    const iframeSrc = html.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1];
    if (iframeSrc) {
      const iframeUrl = new URL(iframeSrc, OFFICIAL_PAGE);
      console.log('Embedded page: ' + iframeUrl.href);
      if (iframeUrl.protocol === 'https:' && iframeUrl.hostname === new URL(OFFICIAL_PAGE).hostname) {
        const iframeResponse = await fetch(iframeUrl, {
          headers: { 'user-agent': 'GRAVITY-AI-release-readiness-check/1.0.0' },
          signal: AbortSignal.timeout(20000)
        });
        console.log('Embedded page HTTP status: ' + iframeResponse.status);
        if (iframeResponse.ok) {
          const iframeHtml = await iframeResponse.text();
          console.log('Embedded page HTML bytes: ' + Buffer.byteLength(iframeHtml));
          const iframeTitle = iframeHtml.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i)?.[1]?.trim();
          console.log('Embedded page title: ' + (iframeTitle || 'not found'));
          const iframeScripts = [...iframeHtml.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
          console.log('Embedded page script files: ' + iframeScripts.length);
          for (const src of iframeScripts.slice(0, 8)) console.log('  embedded script: ' + src);
          try {
            const iframeExe = extractExecutableUrl(iframeHtml, iframeUrl.href);
            console.log('RESULT: Found one unambiguous HTTPS EXE link in embedded page.');
            console.log('Installer URL: ' + iframeExe);
          } catch (error) {
            console.log('Embedded page RESULT: NOT VERIFIED — ' + error.message);
            const contexts = [...iframeHtml.matchAll(/.{0,100}(?:download|installer|windows|setup|\\.exe).{0,160}/gi)]
              .map((m) => m[0].replace(/\\s+/g, ' '));
            console.log('Embedded page download-related snippets: ' + contexts.length);
            for (const snippet of contexts.slice(0, 12)) console.log('  ' + snippet);
          }
        }
      }
    } else {
      console.log('No iframe was found in the page HTML.');
    }
    try {
      const url = extractExecutableUrl(html, OFFICIAL_PAGE);
      console.log('Homepage RESULT: Found one unambiguous HTTPS EXE link on the official host.');
      console.log('Installer URL: ' + url);
    } catch (error) {
      console.log('Homepage RESULT: NOT VERIFIED — ' + error.message);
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
      return;
    }
    if (response.ok) {
      const metadata = await response.json();
      console.log('RESULT: NAME IS ALREADY REGISTERED — ' + (metadata.name || 'name unavailable'));
      console.log('Latest version: ' + (metadata['dist-tags']?.latest || 'none published'));
      console.log('Description: ' + (metadata.description || 'none'));
      console.log('Repository: ' + (metadata.repository?.url || 'not listed'));
      console.log('Maintainers: ' + ((metadata.maintainers || []).map((item) => item.username).join(', ') || 'not listed'));
      console.log('Created: ' + (metadata.time?.created || 'not listed'));
      return;
    }
    console.log('RESULT: NOT VERIFIED — registry returned HTTP ' + response.status + '.');
  } catch (error) {
    console.log('RESULT: NOT VERIFIED — registry request failed: ' + error.message);
  }
}

(async () => {
  await checkOfficialDownloadPage();
  await checkNpmName();
})();
