# 34 · Updating the project from a "changed files" zip

Every update is delivered as a zip that contains **only the files that were added or changed**, in their real folders. These two commands make the zip (developer side) and copy it into your project (your side).

## Folder layout on your computer
```
some-folder/
├── Typing Yatra/            ← your project (DST)
└── typingyatra_v2.5.0.zip   ← the update (ZIP + ".zip")
```
Open a terminal **in `some-folder`** (Git Bash on Windows, Terminal on macOS/Linux).

## 1 · Apply an update (copy only changed files)
Change `ZIP=` to the zip's name **without** `.zip`:

```bash
ZIP="typingyatra_v2.5.0"; DST="Typing Yatra"
unzip -oq "$ZIP.zip" || { echo "Could not unzip $ZIP.zip - nothing was copied."; false; } && {
SRC="$ZIP"; [ -d "$SRC/$ZIP" ] && SRC="$SRC/$ZIP"
ok=0; bad=0; failed=(); while IFS= read -r -d '' f; do rel="${f#$SRC/}"; mkdir -p "$DST/$(dirname "$rel")" && cp -f "$f" "$DST/$rel" && cmp -s "$f" "$DST/$rel" && { rm -f "$f"; ok=$((ok+1)); } || { bad=$((bad+1)); failed+=("$rel"); }; done < <(find "$SRC" -type f -print0)
find "$ZIP" -depth -type d -empty -delete 2>/dev/null; echo "moved: $ok   failed: $bad"
if [ "$bad" -eq 0 ] && [ "$ok" -gt 0 ]; then rm -rf "$ZIP" "$ZIP.zip" && echo "All files copied and checked: $ZIP.zip and the $ZIP folder were deleted."
else echo "NOT deleted: $ZIP.zip and the $ZIP folder are kept (only the failed files are left inside it). Failed files:"; printf '  %s\n' "${failed[@]}"; fi; }
```
What it does, step by step:
1. Unzips into a folder named like the zip (handles zips that contain a top folder or not).
2. Copies each file to the same path inside `Typing Yatra`, creating folders as needed, **overwriting only those files** — nothing else in your project is touched or deleted.
3. Verifies every copy byte-for-byte (`cmp`) and removes it from the unzipped folder only when identical.
4. If everything copied, deletes the zip and the temporary folder. If anything failed, keeps them and lists the failed files so you can retry.

**Files deleted in an update** are listed in the changelog entry (a zip can't express a deletion) — remove them by hand.

## 2 · After applying
```bash
cd "Typing Yatra"
npm install          # only if package.json / package-lock.json changed (the release notes say so)
npm run env:setup    # adds any NEW keys from .env.example to your .env (never overwrites your values)
npm run check        # typecheck + lint + unit tests
npm run build        # or: npm run docker:up   (Docker rebuilds the image)
```

## 3 · Making the zip (developer side)
Run inside the project after committing the release (`BASE` = the last delivered commit or tag):
```bash
BASE="v2.4.1"; NAME="typingyatra_v2.5.0"
rm -rf "/tmp/$NAME" "$NAME.zip"; mkdir -p "/tmp/$NAME"
{ git diff --name-only --diff-filter=ACMR "$BASE" HEAD; git ls-files --others --exclude-standard; } | sort -u | while IFS= read -r f; do
  [ -f "$f" ] && mkdir -p "/tmp/$NAME/$(dirname "$f")" && cp -p "$f" "/tmp/$NAME/$f"; done
git diff --name-only --diff-filter=D "$BASE" HEAD > "/tmp/$NAME/DELETED_FILES.txt"; [ -s "/tmp/$NAME/DELETED_FILES.txt" ] || rm "/tmp/$NAME/DELETED_FILES.txt"
(cd /tmp && zip -qr - "$NAME") > "$NAME.zip"; echo "$(unzip -l "$NAME.zip" | tail -1)"
```
- Only added/changed files are included (`--diff-filter=ACMR`), plus new untracked files that aren't git-ignored — `.env`, `node_modules`, `.next` never go in.
- If files were deleted, `DELETED_FILES.txt` lists them (it is copied into the project too — delete those paths, then delete the txt).
- Check the list before sending: `unzip -l "$NAME.zip"`.
