# ☄️ GRAVITY AI — Windows launcher for npm

Run GRAVITY AI from PowerShell with a simple command.

> **Status:** The Windows GitHub Actions suite currently passes all 5 unit tests. The package is not published to npm. The live Windows download flow and the unscoped npm name `gravity-ai` have not yet been verified, so the install commands below are planned and are not yet available.

## Planned install and launch

```powershell
npm install -g gravity-ai
gravity-ai
```

The first launch is designed to:
1. Read the official GRAVITY AI Windows download page.
2. Find a direct HTTPS `.exe` link hosted on that same official website.
3. Download the file and verify that it has a Windows executable (MZ) header.
4. Save it under your Windows local application data folder.
5. Launch the downloaded application.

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

## Development

Clone the repository, then run:

```powershell
npm test
node .\bin\gravity-ai.js --help
```

The project uses only Node.js built-in modules; there are no runtime npm dependencies.

## Important release checklist

Before publishing to npm:
- Verify the exact npm registry result for `gravity-ai` and confirm the package name can be published by the maintainer.
- Test the live download page and verify that it exposes exactly one direct x64 Windows EXE link.
- Verify the downloaded app's publisher/signature and checksum through the official release process. The MZ-header check only confirms that the file looks like a Windows executable; it does not prove authenticity.
- Test install, first launch, repeat launch, and update on a clean Windows 10/11 x64 machine.
- Update this README with the tested app version and verified download behavior.

## Creator

**Made by Nihaal Menon**

**GRAVITY AI — ASK ANYTHING. IMAGINE EVERYTHING.**
