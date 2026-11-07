# Claude Code project settings (install by hand)

Agents are blocked from writing `.claude/settings.json` or hooks themselves, so these two files live here for Tyler to install once:

```bash
mkdir -p .claude/hooks && cp docs/setup/session-start.sh .claude/hooks/session-start.sh && chmod +x .claude/hooks/session-start.sh && cp docs/setup/settings.json .claude/settings.json && git add .claude && git commit -m "Install Claude Code session hook and permissions" && git push
```

- `session-start.sh` (cloud sessions only): installs Python Playwright 1.63.0 when missing and points it at the preinstalled Chromium. Tested: 1.7 s on first run, 0.11 s once installed; no-op on local machines. Sessions in the "NMB validation" environment already have it from `tools/cloud-setup.sh`.
- `settings.json`: registers the hook and allows the check tools (`tools/check.py`, smoke, equiv, bench, drawprof, screens, decisions, codemap, node_field `--check`) and read-only git commands without a permission prompt. Nothing that writes, pushes or publishes is allowed by it.

After installing, delete this folder.
