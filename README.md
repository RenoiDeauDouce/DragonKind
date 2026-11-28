# DragonKind

A collection of third-party Claude Code skills and one plugin for worldbuilding and game design, kept together for personal use. **None of this content was written by the owner of this repository.** Each part comes from the upstream project listed below, under that project's licence. Licence texts are in [`licenses/`](licenses/).

## Contents

| Path | Upstream | Licence | Notes |
|---|---|---|---|
| `skills/world-builder/` | [markus-michalski/storyforge](https://github.com/markus-michalski/storyforge) v3.8.3 (`skills/world-builder`) | [PolyForm Noncommercial 1.0.0](licenses/storyforge-PolyForm-Noncommercial-1.0.0.txt) (<https://polyformproject.org/licenses/noncommercial/1.0.0>) | Unmodified. **Noncommercial use only.** Needs the StoryForge MCP server to work fully. |
| `skills/ai-game-world-design/` | [nirholas/three.ws](https://github.com/nirholas/three.ws) (`data/skills/development/ai-game-world-design`) | [Apache-2.0](licenses/three.ws-Apache-2.0.txt) (the skill's own frontmatter says MIT) | Unmodified. |
| `skills/rp-world-builder/` | [pathomasco-beep/World-builder-roleplay](https://github.com/pathomasco-beep/World-builder-roleplay) release V2.0 (`world-builder.skill`) | [MIT](licenses/World-builder-roleplay-MIT.txt), (c) 2026 Pierre-Antoine | **Modified:** only the frontmatter `name:` was changed from `world-builder` to `rp-world-builder`, to avoid a name clash with the StoryForge skill. |
| `skills/world-roleplay/` | same repository, release V2.0 (`world-roleplay.skill`) | [MIT](licenses/World-builder-roleplay-MIT.txt), (c) 2026 Pierre-Antoine | Unmodified. |
| `plugins/onlyworlds/` | [OnlyWorlds/toolkit](https://github.com/OnlyWorlds/toolkit) v5.15.0 | MIT (see `plugins/onlyworlds/LICENSE`) | Copied without `.git` and `testing/`. |

The `rp-world-builder` and `world-roleplay` skills are written for claude.ai and save to `/mnt/user-data/outputs/`, which does not exist in Claude Code.

## Use

Skills: copy a folder from `skills/` into a project's `.claude/skills/`.
Plugin: `claude --plugin-dir plugins/onlyworlds`.

The OnlyWorlds plugin can connect to onlyworlds.com with an API key kept in a local `.env` (optional). Never commit a `.env` or key.

## No warranty

Reviewed by reading the files before copying; not audited. Use at your own risk and read upstream terms before reusing any part.
