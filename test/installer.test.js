'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { extractExecutableUrl, extractEmbeddedPageUrl, isAllowedOfficialUrl, isAllowedDownloadUrl } = require('../lib/installer');

test('finds an absolute HTTPS EXE link', () => {
  const html = '<a href="https://gravity-windows.vercel.app/files/Gravity-AI.exe">Download</a>';
  assert.equal(
    extractExecutableUrl(html),
    'https://gravity-windows.vercel.app/files/Gravity-AI.exe'
  );
});

test('resolves a relative EXE link against the official page', () => {
  const html = '<a href="/downloads/Gravity-AI.exe">Download</a>';
  assert.equal(
    extractExecutableUrl(html),
    'https://gravity-windows.vercel.app/downloads/Gravity-AI.exe'
  );
});

test('rejects non-HTTPS executable links', () => {
  const html = '<a href="http://example.com/Gravity-AI.exe">Download</a>';
  assert.throws(() => extractExecutableUrl(html), /No direct .exe download link/);
});

test('refuses to guess when multiple EXE links are present', () => {
  const html = '<a href="/x86.exe">x86</a><a href="/x64.exe">x64</a>';
  assert.throws(() => extractExecutableUrl(html), /multiple EXE downloads/);
});


test('allows only HTTPS EXE downloads on the official host', () => {
  assert.equal(isAllowedDownloadUrl('https://gravity-windows.vercel.app/files/Gravity-AI.exe'), true);
  assert.equal(isAllowedDownloadUrl('http://gravity-windows.vercel.app/files/Gravity-AI.exe'), false);
  assert.equal(isAllowedDownloadUrl('https://example.com/Gravity-AI.exe'), false);
  assert.equal(isAllowedDownloadUrl('https://gravity-windows.vercel.app/files/page.html'), false);
});


test('finds the installer link in the official embedded download page', () => {
  const html = '<a href="/downloads/1.0.2/Gravity-AI-Portable-1.0.2-x64.exe">Download</a>';
  assert.equal(
    extractExecutableUrl(html, 'https://gravity-windows.vercel.app/gravity-ai.html'),
    'https://gravity-windows.vercel.app/downloads/1.0.2/Gravity-AI-Portable-1.0.2-x64.exe'
  );
});

test('extracts the same-host HTTPS embedded download page', () => {
  const html = '<iframe class="frame" src="/gravity-ai.html" title="GRAVITY AI"></iframe>';
  assert.equal(
    extractEmbeddedPageUrl(html),
    'https://gravity-windows.vercel.app/gravity-ai.html'
  );
});

test('returns null when the homepage has no iframe', () => {
  assert.equal(extractEmbeddedPageUrl('<main>Download GRAVITY AI</main>'), null);
});

test('rejects an embedded page hosted outside the official domain', () => {
  const html = '<iframe src="https://example.com/gravity-ai.html"></iframe>';
  assert.throws(() => extractEmbeddedPageUrl(html), /not on the approved official HTTPS host/);
});

test('allows official HTTPS pages but not an external or insecure host', () => {
  assert.equal(isAllowedOfficialUrl('https://gravity-windows.vercel.app/gravity-ai.html'), true);
  assert.equal(isAllowedOfficialUrl('http://gravity-windows.vercel.app/gravity-ai.html'), false);
  assert.equal(isAllowedOfficialUrl('https://example.com/gravity-ai.html'), false);
});
