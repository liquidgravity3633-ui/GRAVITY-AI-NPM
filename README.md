# ☄️ GRAVITY AI — Windows launcher for npm

Run GRAVITY AI from PowerShell with a simple command.

> **Status:** Windows GitHub Actions passed all 13 unit tests and `npm pack --dry-run`. A separate Windows smoke test successfully downloaded the complete official x64 installer (`Gravity-AI-Portable-1.0.2-x64.exe`, 111,385,072 bytes), verified its Windows `MZ` header, calculated SHA-256 `0d4f05dc0404db657f1af4e4f809030dc0355cd0bb7b4e98146546a2335e7c55`, and removed the temporary copy without launching it. The official page's embedded `/gravity-ai.html` provides the download URL; its redirect to Dropbox's CDN is explicitly allow-listed. Authenticode publisher/signature validation and launching the application on a clean Windows machine remain untested. The npm package `gravity-ai-nihaal-menon` is not published; the registry had no record for it at the last check. The requested name `gravity-ai` is already registered (with no published versions visible).

## Planned install and launch

```powershell
npm install -g gravity-ai-nihaal-menon
gravity-ai
```

The npm package name is `gravity-ai-nihaal-menon`; the installed PowerShell command remains `gravity-ai`.

The first launch is designed to:
1. Read the official GRAVITY AI Windows download page.
2. Read its embedded `/gravity-ai.html` page and find the direct HTTPS x64 `.exe` link.
3. Follow only approved official-site and Dropbox download-CDN redirects.
4. Download the file and verify that it has a Windows executable (MZ) header.
5. Save it under your Windows local application data folder.
6. Launch the downloaded application.

The launcher does **not** run during npm installation. It only downloads and launches the app when you run `gravity-ai`.

## Commands

| Command | Description |
| --- | --- |
| `gravity-ai` | Download the app if needed, then launch it |
| `gravity-ai --update` | Download the current EXE again from the official page, then launch |
| `gravity-ai --download-only` | Download without launching |
| `gravity-ai --open-site` | Open the official download page |
| `gravity-ai --help` | Show help |
| `gravity-ai --version` | Show launcher version |

## Requirements

- Windows 64-bit (x64)
- Node.js 18 or later
- npm
- Internet connection for the initial download and updates

## Official links

- **GRAVITY AI Windows downloads:** https://gravity-windows.vercel.app/
- **GRAVITY AI web app:** https://gravity-ai-ask-anything.lovable.app/
- **Source repository:** https://github.com/liquidgravity3633-ui/GRAVITY-AI-NPM
- **npm package name (planned):** `gravity-ai-nihaal-menon`

## Development

Clone the repository, then run:

```powershell
npm test
node .\bin\gravity-ai.js --help
```

The project uses only Node.js built-in modules; there are no runtime npm dependencies.

## Important release checklist

Before publishing to npm:
- Recheck `gravity-ai-nihaal-menon` in the npm registry immediately before publishing; a missing registry record is not a guarantee that publication will succeed.
- Publish from the maintainer's authenticated npm account. Never paste an npm password or token into chat.
- Download the entire installer on a clean Windows 10/11 x64 machine, then verify its publisher/signature and checksum.
- Verify the downloaded app's publisher/signature and checksum through the official release process. The MZ-header check only confirms that the file looks like a Windows executable; it does not prove authenticity.
- Verify the Authenticode publisher/signature, then test first launch, repeat launch, and update on a clean Windows 10/11 x64 machine.
- Update this README with the tested app version and verified download behavior.

## Creator

**Made by Nihaal Menon**

**GRAVITY AI — ASK ANYTHING. IMAGINE EVERYTHING.**
