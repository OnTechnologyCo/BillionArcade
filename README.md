# BillionArcade

**English** | [한국어](README.ko.md)

A free, self-hosted Windows web game portal where you can **create new browser games and customize your portal site directly from Claude, ChatGPT, or Gemini** using **MCP (Model Context Protocol)**.

> **Download Windows Installer (`BillionArcade-Setup.exe`):** [GitHub Releases (Latest)](https://github.com/OnTechnologyCo/BillionArcade/releases/latest)

---

## Highlights

- **Create & Update Games Directly from AI Chat (MCP `v2.4.0`):** Connect **Claude**, **ChatGPT**, or **Gemini** via Streamable HTTP + OAuth 2.1 (Dynamic Client Registration + PKCE + OIDC discovery). No API keys or local LLM CLIs are required on the server—describe a 2D or 3D browser game in chat, preview it in an isolated sandbox, and publish it straight to your arcade.
- **Customize Your Portal & Custom Pages Live:** Use built-in MCP site tools (`arcade_site_read` / `arcade_site_write`) to redesign your portal homepage (`data/hub/index.html`) or create custom pages under `/pages/<slug>/` with automatic backups and zero server restarts.
- **Built-in Multi-Provider HTTPS Tunneling:** Connect from anywhere (including mobile) with **Cloudflare Tunnel (Fixed & Quick)**, **Tailscale Funnel / Private HTTPS**, **ngrok**, or **SSHTunnel**—complete with a 1-click **External HTTPS & MCP Self-Diagnostic** panel and WinGet/Scoop tool auto-detection.
- **One-Click Windows Installer:** Bundles Node.js, tunnel/HTTPS runtimes, a Windows system tray manager, **English / Korean UI**, and starter browser games.
- **Security Isolation by Design:** Game execution (`18188`), OAuth consent/member login (`18191`), and local administration (`18189`) run on strictly separated origins so untrusted game scripts can never access admin credentials or OAuth tokens.

---

## Quick Start

### Option 1 — Windows Installer (Recommended)
1. Download **`BillionArcade-Setup.exe`** from [GitHub Releases](https://github.com/OnTechnologyCo/BillionArcade/releases/latest).
2. Run the wizard (installs to `%LOCALAPPDATA%\BillionArcade` by default—no admin rights required unless opening Windows Firewall).
3. Open your portal at `http://localhost:18188` and the local admin panel at `http://127.0.0.1:18189`.

### Option 2 — Run from Source
Requires **Node.js 24+** (`node:sqlite` support):

```powershell
git clone https://github.com/OnTechnologyCo/BillionArcade.git
cd BillionArcade
node server.js
```

---

## Connecting Claude, ChatGPT, or Gemini (MCP)

1. Open **Admin (`http://127.0.0.1:18189`) → External Access · Tunnel** and enable a public HTTPS tunnel (**Cloudflare Fixed**, **Tailscale Funnel**, or **Cloudflare Quick** for instant testing).
   - Keep **MCP OAuth Login · Separate HTTPS (`publishAccount`)** enabled (on by default).
   - Click **External Access · MCP Diagnostics** to verify HTTPS and OIDC/DCR endpoints.
2. Copy the **`https://<your-game-tunnel>/mcp`** URL shown on the Tunnel or Admin screen.
3. Add it as a Custom MCP Connector in **Claude**, **ChatGPT**, or **Gemini** using **OAuth (Dynamic Client Registration)** and approve access with your arcade administrator password.
4. Ask your AI chat to build a new game, update an existing one, or customize your portal site!

For provider-specific guides, see [docs/MCP_GUIDE.md](docs/MCP_GUIDE.md), [docs/GEMINI_MCP.md](docs/GEMINI_MCP.md), and [docs/TUNNEL_PROVIDERS.md](docs/TUNNEL_PROVIDERS.md).

---

## Included Games & Directory Layout

The repository includes **6 starter games** (`ludo`, `mahjong`, `block-puzzle`, `mini-factory`, `mini-kart`, `point-wing`); the Windows installer bundles the first 3 by default (`installer/default-games.json`).

| Path | Purpose |
|---|---|
| `server.js` | Portal server (`http://localhost:18188`) |
| `hub/index.html` | Default portal homepage (overrides saved in `data/hub/index.html`) |
| `admin/`, `lib/` | Local admin UI, MCP server (18 tools), tunnel & HTTPS managers |
| `account/` | Separated OAuth consent & optional member/shop origin (`18191`) |
| `tray/` | Windows system tray manager & ZIP game auto-importer |
| `titles/<id>/` | One folder per browser game (`index.html` + `game.json`) |
| `data/` | Persistent local config, custom portal HTML, `/pages/<slug>`, and OAuth state |

### Add a Game Manually
1. Create a folder under `titles/<game-id>/` (lowercase letters, numbers, hyphens).
2. Add `index.html` and `game.json` (`{"title": "My Game", "category": "Arcade", "hidden": false}`).
3. Refresh `http://localhost:18188`—no server restart required.

---

## Rebuild the Windows Installer

```powershell
npm ci --prefix lib/image-codecs --ignore-scripts
npm ci --prefix lib/model-codecs --ignore-scripts
powershell -NoProfile -ExecutionPolicy Bypass -File installeruild.ps1
```

Outputs `dist\BillionArcade-Setup-<version>.exe` and `dist\BillionArcade-Setup.exe` using the built-in Windows `.NET Framework` compiler (`csc.exe`), Node.js 24+, and Go.

---

## Documentation & Notices

- **Korean README:** [README.ko.md](README.ko.md)
- **Game & Portal Guides:** [GAME_DEV_GUIDE.md](GAME_DEV_GUIDE.md) · [PORTAL_DEV_GUIDE.md](PORTAL_DEV_GUIDE.md) · [docs/MCP_GUIDE.md](docs/MCP_GUIDE.md) · [docs/TUNNEL_PROVIDERS.md](docs/TUNNEL_PROVIDERS.md)
- **License & Notices:** **MIT License** (commercial use allowed — see [LICENSE](LICENSE)) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) · [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md)

---

## Support (Optional)

BillionArcade is free and open-source under the MIT License. If you find it useful and would like to support ongoing development, voluntary donations are always appreciated:

- **Solana (SOL):** `3VdRemV8svZY9nW2aYDYzcYhWLk7QagDauGnKx2jRVhH`
- **Ethereum (ETH):** `0x99999999237697756C8f7933A7c849F267ee7349`
- **BNB Smart Chain (BNB):** `0x99999999237697756C8f7933A7c849F267ee7349`
