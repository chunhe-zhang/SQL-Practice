# Shared portfolio releases

This project shares the public version of `chunhe-zhang/Personal-Website`. For a user-requested AI site update, follow the release instructions in [Personal-Website/AGENTS.md](https://github.com/chunhe-zhang/Personal-Website/blob/main/AGENTS.md). Include one update in the central `releases.json` per delivered request, even when several projects change. Use the highest applicable level across the request. Keep this repository independently deployable.

The shared command is `node tools/release.mjs --ai <major|minor|patch> <stable-id> "Areas" "Title" "Note"` in Personal-Website. Validate with `node tools/release.mjs --check`. Avoid duplicate entries on retries. No version changes for ordinary use, code submissions, progress, personal plans, edits to existing wording or release bookkeeping.
