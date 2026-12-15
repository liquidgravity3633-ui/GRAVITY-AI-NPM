#!/usr/bin/env node
'use strict';

const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs/promises');
const { downloadOfficialApp, getInstallPath, isValidWindowsExecutable } = require('../lib/installer');

function printHelp() {
  console.log(`
GRAVITY AI for Windows

Usage:
  gravity-ai              Download (if needed) and launch GRAVITY AI
  gravity-ai --update     Download the latest EXE listed on the official site
  gravity-ai --download-only
                          Download without launching
  gravity-ai --open-site  Open the official download website
  gravity-ai --help       Show this help
  gravity-ai --version    Show launcher version

Official download source: https://gravity-windows.vercel.app/
`);
}

async function openOfficialSite() {
  const { spawn } = require('node:child_process');
  const child = spawn('cmd.exe', ['/d', '/s', '/c', 'start', '', 'https://gravity-windows.vercel.app/'], {
    windowsHide: true,
    detached: true,
    stdio: 'ignore'
  });
  child.unref();
}

async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') {
    throw new Error('GRAVITY AI desktop launcher currently supports 64-bit Windows only.');
  }
  if (process.version.match(/^v(\d+)/) && Number(RegExp.$1) < 18) {
    throw new Error('Node.js 18 or later is required. Update Node.js, then try again.');
  }

  const args = new Set(process.argv.slice(2));
  if (args.has('--help') || args.has('-h')) return printHelp();
  if (args.has('--version') || args.has('-v')) return console.log('1.0.0');
  if (args.has('--open-site')) return openOfficialSite();

  const installPath = getInstallPath();
  let executableExists = false;
  if (!args.has('--update')) {
    try {
      executableExists = await isValidWindowsExecutable(installPath);
    } catch {}
  }

  if (!executableExists) {
    console.log('☄️  Finding the Windows download published on the official GRAVITY AI website...');
    const result = await downloadOfficialApp();
    console.log(`Downloaded GRAVITY AI (${result.fileName}) to:`);
    console.log(result.path);
  } else {
    console.log('GRAVITY AI is already downloaded.');
  }

  if (args.has('--download-only')) {
    console.log('Download complete. Run "gravity-ai" to launch GRAVITY AI.');
    return;
  }

  const { spawn } = require('node:child_process');
  const child = spawn(installPath, [], {
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  });
  child.once('error', (error) => {
    console.error('Could not launch GRAVITY AI:', error.message);
    process.exitCode = 1;
  });
  child.unref();
  console.log('Launching GRAVITY AI...');
}

main().catch((error) => {
  console.error(`\nGRAVITY AI launcher: ${error.message}\n`);
  console.error('You can open the official download page: https://gravity-windows.vercel.app/');
  process.exitCode = 1;
});
