## Create games through external AI chat (MCP)

The embedded LLM studio has been replaced by an authenticated `/mcp` endpoint on the game tunnel. Use Streamable HTTP and OAuth dynamic client registration. Consent runs on the separate account HTTPS origin. See [MCP guide](docs/MCP_GUIDE.md) for tools, limits and service availability (including Gemini region restrictions). Existing games and private settings are preserved.


# BillionArcade (game portal)

[한국어](README.md) | **English**

## Overview and language selection

Includes **Ludo, Mahjong Solitaire, Block Puzzle, Mini Factory, Mini Kart, and Point Wing** (the Windows installer bundles the first three games by default). Download `BillionArcade-Setup.exe` from [GitHub Releases](https://github.com/OnTechnologyCo/BillionArcade/releases) or run directly with `node server.js`.

Choose **한국어 / English** at the top of the portal, administrator or member page. The selection is remembered without clearing input or conversations. The tray **Language / 언어** menu and the top right of Setup also offer language selection. New AI explanations follow the language chosen when sent. Existing conversations, operator-written policies and product descriptions retain their original text. Games follow the language selected in the portal.

See [LICENSE](LICENSE), [third-party notices](THIRD_PARTY_NOTICES.md), [privacy guidance](PRIVACY.md), and [security guidance](SECURITY.md).

http://localhost:18188 (the external address is `publicUrl` in `config.json`).

The default installation includes **three games: Ludo, Mahjong Solitaire, and Block Puzzle**.

Open **Administrator · MCP connection** from the portal or tray. The default local administrator URL is `http://127.0.0.1:18189`. Configure the tunnel and copy the MCP URL. Generation happens in external AI chat; no LLM API key or CLI login is required on the arcade server.

The LLM can also modify files in an installed copy. Main-page overrides placed at `data/hub/index.html` survive updates. See [PORTAL_DEV_GUIDE.md](PORTAL_DEV_GUIDE.md) for architecture, MCP settings, external HTTPS, and tunnel configuration, and [MANUAL.html](MANUAL.html) for user procedures.

| Path under `games/` | Purpose |
|---|---|
| `server.js` | Portal server (`node server.js`, port 18188) |
| `hub/index.html` | Main page and game list |
| `admin/`, `lib/` | Administrator, MCP integration |
| `data/` | Private administrator settings, conversations, and main-page overrides; retained on update |
| `tray/` | Tray app: server startup/monitoring and game import/management |
| `import/` | Drop game ZIPs here for automatic registration; results go to `done/` or `failed/` |
| `titles/<id>/` | One directory per game |
| `titles/<id>/index.html` | Required; the game is served at `/<id>/` |
| `titles/<id>/game.json` | Required; without it the game is absent from the list |
| `titles/<id>/cover.svg\|png\|jpg\|webp` | Optional list thumbnail; a 5:3 ratio is recommended |
| `logs/` | server.log, tray.log, import.log |
| `_backup/` | Replaced versions |
| `_trash/` | Deleted games, which can be restored |

## Add a game

1. Create a directory under `titles/`. Its name becomes the URL; use lowercase English letters, numbers, and hyphens, such as `snake-2048`.
2. Put `index.html` in it. Reference other files using relative paths, such as `./game.js`.
3. Add `game.json`. Use `"hidden": true` during development and set it to false when finished.
4. Add a return link to the main page (`href="/"`) in the game screen.

No server restart is needed. The main page reads `titles/` again for every request.

### game.json

```json
{
  "title": "Example Puzzle",
  "description": "카드에 두 줄까지 표시되는 설명",
  "category": "퍼즐",
  "tags": ["퍼즐", "캐주얼"],
  "color": "#8a2ee6",
  "added": "2026-09-16",
  "order": 10,
  "progress": { "key": "example_puzzle_level", "label": "레벨 {v} 진행 중" },
  "hidden": false
}
```

The original Korean example values are retained above: the description is displayed in up to two lines on the card, the category/tags mean Puzzle/Casual, and the progress label means “Level {v} in progress.”

| Field | Description |
|---|---|
| title | Card title. Defaults to the directory name; the game.json file itself is required. |
| description | Card description. |
| category | Main-page category, following Google Play classifications: Action, Arcade, Puzzle, Casual, Board, Card, Sports, Racing, Strategy, Idle, Word, and Multiplayer. An unknown name is appended as a new category; an empty value becomes Other (기타). Icons, colors, and ordering are defined in CATEGORIES in hub/index.html. |
| tags | List of tags. |
| color | Card accent color; also the background when there is no thumbnail. |
| added | Date added. Shows a NEW badge for 14 days. |
| order | Lower values appear first (default 1000). Ties show the more recently added game first. |
| progress | A localStorage key written by the game. If a value exists, progress appears on the card. |
| hidden | true hides the game from the list; its URL remains accessible. |

## Import games (recommended)

A game package is a **ZIP** containing `index.html` and `game.json`, optionally `cover.*` and other files. Put files at the ZIP root or inside a single directory.
The game ID comes from `"id"` in game.json, or otherwise the directory name or ZIP filename.

- **Automatic:** Drop a ZIP into `import/`. The tray checks and registers it within three seconds. If the ID exists, the previous version is retained in `_backup/` before replacement. Successful ZIPs move to `import/done/`; failed ZIPs move to `import/failed/`, with the reason in a matching .txt file.
- **Manual:** Right-click the tray and open **Game management (게임 관리)** to import a ZIP/directory, switch public/hidden status, delete a game (move it to `_trash/`), or open it on the site.

The server re-reads `titles/` on every request, so neither a restart nor a build is needed in either case.

## Tray app

`tray/start-tray.vbs` launches `tray/ArcadeTray.ps1` without a window. A Windows Startup shortcut named “억만 아케이드 서버” starts it automatically at login.

- Icon colors: green = running; orange = starting; gray = stopped; red = error. Double-click to open the site.
- A crashed server is restarted. Five crashes within one minute stop automatic restarts and turn the icon red.
- Menu: status/uptime, open site, administrator/MCP connection, initial administrator code, copy address, game management, import directory, restart/stop server, log directory, enable/disable automatic startup, and exit.
- Save `.ps1` files as **UTF-8 with BOM** so Korean text works in Windows PowerShell 5.1.

## Restart the server

Choose **Restart server (서버 재시작)** from the tray menu. If the tray is not running, launch `tray/start-tray.vbs`.

## Installer (another PC)

Install using the single file `dist\BillionArcade-Setup.exe`. It includes Node.js and the three default board/tile games. External AI chat connects through MCP; server-side LLM CLI/API credentials are not required.

- The wizard lets you choose the installation directory (default `%LOCALAPPDATA%\BillionArcade`, no administrator rights needed), port, external address, automatic startup, firewall opening, desktop shortcut, and whether to launch afterward.
- It registers a Start-menu shortcut and an entry in Apps & Features (Add/Remove Programs). The uninstaller is `uninstall.exe` and asks whether to keep added games and settings.
- Running the installer again updates an existing installation while preserving additional games, `config.json`, and `data/`.
- Silent installation: `BillionArcade-Setup.exe /S /dir=<path> /port=18188 /url=http://<host>:18188 /noautostart /nofirewall /nodesktop /norun`.
- Silent removal: `uninstall.exe /S [/keepdata]`.

### Rebuild the installer

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File installer\build.ps1
```

Uses the built-in Windows .NET Framework compiler (`csc.exe`), Node.js (24+), and Go (for the tunnel helper). Outputs `dist\BillionArcade-Setup-<version>.exe` and `dist\BillionArcade-Setup.exe`, bundling `server.js`, `hub`, `admin`, `lib`, `tray`, the three default games, Node.js, tunnel/HTTPS runtimes, and docs. Default games are configured in `installer/default-games.json`.

## Your own game-creation platform

Operators create and update games through external MCP chat. Configure guest/registration policies and products under **Members · shop**, and expose `/account` to visitors. The member-service default port is **18191**, with a separate origin from the game and administrator services. The store currently uses **test payments with no actual charge**. Live payment-provider integration, social login, and integration with existing game saves are not included. Usage and analysis of G123's public workflow: [PLATFORM_GUIDE.md](PLATFORM_GUIDE.md).

Validation: [VERIFICATION.md](docs/VERIFICATION.md). Tunnel providers: [TUNNEL_PROVIDERS.md](docs/TUNNEL_PROVIDERS.md).

## SSHTunnel external access

Open the tray's SSHTunnel menu or the link in administrator connection settings. Sign in locally and configure the relay SSH address, user, access key and pinned SHA256 host fingerprint. The feature is disabled by default. Games and optional member services use separate HTTPS origins; the administrator is not automatically published. Existing direct URLs and user data are preserved. See docs/SSHTUNNEL.md.
