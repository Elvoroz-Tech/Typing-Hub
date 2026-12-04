# File delivery: how changes are handed over and applied

**Standing rule for every AI assistant and developer:** deliver **only the files that changed**, inside a zip, in **exactly the same folder structure as the project**. Never send the whole project for a small change.

## Zip format
* Zip name: `<ZIP>.zip`, containing one top folder `<ZIP>/`.
* Inside it, every changed or new file sits at its project path, e.g. `<ZIP>/src/app/layout.tsx`, `<ZIP>/docs/13-seo.md`.
* No patches, notes, build output, `node_modules`, `.next` or `.env` files.
* Leave out files whose only change is cosmetic (e.g. a `package.json` version bump) unless they are needed.

## Applying a delivery
The project folder (`Typing Yatra`) and the zip must be in the **same parent folder**. Open Git Bash / a terminal in that parent folder, set `ZIP` to the zip name (without `.zip`) and run:

```bash
ZIP="typingyatra_cf_analytics"; DST="Typing Yatra"
unzip -oq "$ZIP.zip" || { echo "Could not unzip $ZIP.zip - nothing was copied."; false; } && {
SRC="$ZIP"; [ -d "$SRC/$ZIP" ] && SRC="$SRC/$ZIP"
ok=0; bad=0; failed=(); while IFS= read -r -d '' f; do rel="${f#$SRC/}"; mkdir -p "$DST/$(dirname "$rel")" && cp -f "$f" "$DST/$rel" && cmp -s "$f" "$DST/$rel" && { rm -f "$f"; ok=$((ok+1)); } || { bad=$((bad+1)); failed+=("$rel"); }; done < <(find "$SRC" -type f -print0)
find "$ZIP" -depth -type d -empty -delete 2>/dev/null; echo "moved: $ok   failed: $bad"
if [ "$bad" -eq 0 ] && [ "$ok" -gt 0 ]; then rm -rf "$ZIP" "$ZIP.zip" && echo "All files copied and checked: $ZIP.zip and the $ZIP folder were deleted."
else echo "NOT deleted: $ZIP.zip and the $ZIP folder are kept (only the failed files are left inside it). Failed files:"; printf '  %s\n' "${failed[@]}"; fi; }
```

What it does: unzips, copies each file into `Typing Yatra` at the same path (creating folders), verifies every copy byte-for-byte, then deletes the zip and the unzipped folder **only if every file copied correctly**. Otherwise it keeps them and lists the failed files.

## Review, then commit and push
Files are **replaced whole**, so anything you edited in those files since the delivery was made is overwritten. Always review before committing:

```bash
cd "Typing Yatra"
git status
git diff                       # read every red (removed) line
# If something of yours was removed (e.g. Google Analytics), restore that file and re-apply only the new lines:
#   git checkout -- path/to/file
git add -A
git commit -m "<short description of the change>"
git push
```

**Until the domain moves:** Vercel deploys automatically after the push. If the delivery added a `NEXT_PUBLIC_*`
variable, add it in Vercel → Settings → Environment Variables and **Redeploy** (these are read at build time).

**On the VPS** (staging now, the live site after the move; `ssh proofrix-vps`, as `ubuntu`):
```bash
app typingyatra update          # git pull --ff-only → rebuild → health check → "[typingyatra] deployed <commit>"
```
If the delivery added a variable: `app typingyatra shell` → `npm run env:setup` (appends the new keys, never changes
yours) → `nano .env` → `npm run env:check` → `exit`, then `app typingyatra update`. Script/doc-only changes:
`app typingyatra git pull --ff-only` is enough. Something wrong after an update: `app typingyatra rollback`.

**Deployment log:** while the move is in progress, every step goes into `docs/FIRST_VPS_DEPLOYMENT.md` (never secrets).
