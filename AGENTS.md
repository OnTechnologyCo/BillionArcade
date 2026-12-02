# AGENTS.md

This folder is the "억만 아케이드" web game portal. Before creating or modifying any game, read
[GAME_DEV_GUIDE.md](GAME_DEV_GUIDE.md) in full and follow its rules, quality bar, test checklist
and delivery steps (package as a zip → drop into `import/`). Portal code: `server.js`, `hub/`,
`tray/` (see README.md). Games live in `titles/<id>/`; never reference files outside a game's own folder.

If a `DEVELOPMENT.md` file exists in this folder, this is the source repository (not an installed copy): read it first and follow its workflow (edit here, test on the dev server, then `deploy.ps1`).

For portal, administrator, LLM, or installed-page customization work, read [PORTAL_DEV_GUIDE.md](PORTAL_DEV_GUIDE.md).
Administrator settings live in `admin/` and `lib/studio.js`; remote MCP lives in `lib/mcp.js` and `lib/mcp-workspace.js`. The embedded LLM studio has been removed. Read `docs/MCP_GUIDE.md` for external chat workflows. Preserve private `data/` and `license.key`; never package them.

## Rights review (mandatory)
Read [LICENSING_POLICY.md](LICENSING_POLICY.md) before any game creation, modification, asset import or packaging.
Do not assume that an entire asset repository is cleared. Verify each file, preserve required notices, and record provenance.
Prefer independently authored code, procedural graphics, synthesized audio and system fonts; never copy commercial game content or waive the owner's rights.
New games must include CREDITS.txt and RIGHTS_MANIFEST.json, including when no third-party material is used.
Report the limits of the review; new-game checks do not clear existing games or establish worldwide legal clearance.
