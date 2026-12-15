# Archive: revision 1–2 evidence that existed only in the old worktree

> Aamantra rendering PoC · archived 15 Dec 2026 on `main` · PO approval 15 Dec 2026
> Historical evidence. **Do not regenerate, edit or overwrite.** It is not used by any script.

## What this is
**Where the files came from.**
- The PoC was copied into `main` on 14 Dec 2026 (commit `68c1248`). After that, revision 3 re-ran the tests and overwrote these output files in `main`.
- These 59 files are the earlier versions, kept from the old `aamantra-poc` worktree. Nothing else held them.
- Their numeric results were already committed: `report/data/rev1/` for revision 1 and `report/data/gate1-blockers/` for revision 2. This archive keeps the files those results were measured from.

**The files.** All are synthetic: made-up names, a generic venue, the placeholder number `+91 90000 00000` and a generated photo.

| Folder | Revision | Files | Produced by | Results file |
|---|---|---|---|---|
| `rev1/out/pdf-checks/` | 1 (React renderer, 14 Dec 2026, 13:08–13:10 IST) | 24 print PDFs (F1–F3 × en/mr/hi/gu × A5/A4) + `det.pdf` (determinism check) | `scripts/pdf-checks.mjs` as of `68c1248` | `report/data/rev1/pdf-checks.json` |
| `rev1/out/m4/`, `rev1/out/m4.log` | 1 (13:22–13:25) | 12 A5 PDFs for M4 level 3 + the run's console log | `scripts/m4-parity.mjs` as of `68c1248` | `report/data/rev1/m4-parity.json` |
| `rev1/out/id-checks/` | 1 (13:25–13:26) | 12 D1 PDFs + 4 page-2 PNGs. `d1a` = setContent path, `d1b` = URL path | `scripts/image-draft-checks.mjs` as of `68c1248` | `report/data/rev1/image-draft-checks.json` |
| `rev2/experiments/p3/out/` | 2 (16:51 IST) | A5 and A4 PDFs sized by CSS mm | `experiments/p3/page-box-sweep.mjs` | `report/data/gate1-blockers/p3-page-box-sweep.json` |
| `rev2/experiments/pdf-extraction/out/` | 2 (17:03 IST) | 2 controlled single-font PDFs + the diagnosis JSON | `experiments/pdf-extraction/extraction-diagnosis.mjs` | `report/data/gate1-blockers/pdf-extraction-diagnosis.json` |

**How revisions were assigned.** Each revision was assigned from the file's modification time, matched to the time its results file was written. Under each `revN/` folder, files keep their original relative paths. The PoC `.gitignore` has a narrow exception so that the `out/` folder names here are committed. `out/` folders elsewhere are still ignored.

## Manifest and checks
- **`MANIFEST.tsv`.** One row per file, giving:
  - the archive path and the original path;
  - the revision;
  - the size and SHA-256 of the archived bytes;
  - the size and SHA-256 of the original bytes;
  - whether the two are identical;
  - the original modification time;
  - the context, the results file, and any note.
- **`SHA256SUMS`.** Checksums of the archived bytes. Check with `sha256sum -c SHA256SUMS` from this folder.

## Decisions (none silent)
1. **Duplicates are kept.** There are two pairs of byte-identical files: `d1a-F2-en-2.png` = `d1b-F2-en-2.png`, and `d1a-F2-mr-2.png` = `d1b-F2-mr-2.png`. Identity is the expected D1 result: the two render paths must produce the same pixels. So both copies of each pair are archived.
2. **One file has a machine path redacted.** That file is `rev2/experiments/pdf-extraction/out/extraction-diagnosis.json`.
   - **What changed:** the original contained the old worktree's full local path three times, which includes the Windows user-profile name. The archived copy replaces that path with `.`. It is byte-identical to the copy already committed at `report/data/gate1-blockers/pdf-extraction-diagnosis.json`.
   - **The original can be rebuilt exactly.** Replace each `".\\` that begins a file path with the old worktree path, JSON-escaped (`C:\\Users\\<user>\\aamantra-poc\\poc\\rendering\\`). This reproduces the original's SHA-256 and size, as recorded in the manifest; it was verified on 15 Dec 2026.
   - **The other 58 files are byte-for-byte identical to the originals.**
3. **Nothing was regenerated.** These are the original bytes, apart from the one redaction above. The original modification times are kept on disk and recorded in the manifest.

## Content checks (15 Dec 2026)
- **Local paths and secrets.** The archived files contain no local user paths, email addresses, tokens or keys. The original diagnosis JSON had the paths described above.
- **PDF metadata** holds only `Creator`/`Producer` (HeadlessChrome 160, Skia) and a `Title` of `about:blank` or a local test-server address (`127.0.0.1:<port>/doc`). There are no author or user fields.
- **PDF text** (`pdftotext`) holds only synthetic fixture content.
