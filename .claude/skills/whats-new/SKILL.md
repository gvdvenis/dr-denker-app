---
name: whats-new
description: Write the "What's new" entry players see after an update (src/whats-new.json), from the changes since the last entry. Use when asked for release notes or "what's new", or before a release PR is merged into main.
---

# What's new

`src/whats-new.json` holds the notes the app shows once after an update (`src/components/WhatsNewSheet.vue`). Newest entry first; its `version` is the app's version, also shown in the About sheet:

```json
[{ "version": "1.1.0", "nl": ["..."], "en": ["..."] }]
```

## Steps

1. Find the changes since the last entry. The last commit that touched the file is the base:
   ```bash
   base=$(git log -1 --format=%H -- src/whats-new.json)
   git log --no-merges --format='%h %s%n%b' $base..HEAD
   git diff --stat $base..HEAD -- src public index.html
   ```
   Read the diff of a commit when its subject does not say what a player sees.
2. Keep only what a player notices: new features, changed screens, fixed bugs they could hit, puzzle corrections. Leave out workflows, docs, scripts, refactors and invisible fixes. If nothing is left, add no entry and say so.
3. Add one entry at the top of the array:
   - `version`: one step up from the newest entry. Something new for players: middle number (1.1.0 → 1.2.0). Only fixes or corrections: last number (1.1.0 → 1.1.1). The first number only when the user asks. If the newest entry isn't in `origin/main` yet, it is this release's entry: extend it and keep its version.
   - `nl` and `en`: the same 1 to 5 lines, one short sentence each, from the player's view ("je", no technical words). Dutch is the main language; write it first, not as a translation.
   - Most noticeable change first.
4. Show the lines to the user, then commit the file with the release (it must be in the build that ships these changes).

The What's new workflow (.github/workflows/whats-new.yml) fails a pull request into main that changes what players get without touching this file. With the `CLAUDE_CODE_OAUTH_TOKEN` secret set, it runs this skill itself and pushes the entry to the PR branch. The label `no-whats-new` skips the check.
