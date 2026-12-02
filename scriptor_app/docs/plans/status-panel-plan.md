# Status Panel in chapters, Class Awakening, Save to phone

Status: **done 2026-12-02** (committed cff7515, installed on the phone). Built 2026-12-02 (owner said "Okay"), QA fixes done the same day: an update keeps the writer's own 【 】
lines after a panel, the presets moved to `extraPresets.ts`, a backup can be saved to the phone. Typecheck, Jest (2219)
and lint (0 errors) pass. Tested on the emulator 2026-12-02 (insert, Edit → Update, Undo, backup saved, cancelled and
shared; fixed there: the panel sheets' footer buttons, the panel text's colour on the paper page). Every backup button (Library ⋯, Settings, Backups, Import & export) now
offers Save to this phone or Share, from `src/ui/exchange/BackupSave.tsx`. Owner kept Edit → "Update the panel" in place of a ⋮ "Refresh from sheet" (Decision 1, changed 2026-12-02).

Change from the plan: a panel is **not** a new kind of block. The manuscript format must stay readable by the Flutter
app, so a panel is plain paragraphs of 【 】 lines. The Name is linked to the character with the existing entity link.
The editor draws a run that starts with 【Status Panel】 as a box with an Edit button (`editor-web/panels.ts`).
Reading mode and exports show the lines as written. Reading mode never indents them. The EPUB still indents them,
because EPUB output must stay byte-identical to the Flutter app's (dartAgreement test).
Mock-ups: https://claude.ai/artifact/XXtVELjN9kqe5UZFqSDuD9 (4 step-by-step flows, plus a "Final look" page).

## Plan 1: a Status Panel inside a chapter

**Goal:** while writing, insert a character's status panel into the chapter. Editing the panel edits the character's
sheet. In Reading mode and in every export, it shows as plain written text.

1. **Panel block in the editor** (`editor-web/extras.ts`, `editor-web/main.ts`): a new Tiptap node `statusPanel`, an
   atom block. It stores `entryId`, `systemId`, the chosen parts, and a snapshot of the values it shows. After this,
   regenerate `src/editor/editorPage.generated.ts`.
2. **Insert option** (`src/ui/write/EditorPane.tsx`): an "Insert Status Panel" item in the toolbar. It opens a sheet
   (mock 1A) that lists only characters with a sheet in any System (all presets plus Class Awakening) and lets the
   writer pick which parts to show.
3. **Live editing** (mock 1B): tapping a part in the panel opens the existing sheet editors (`src/ui/systems/*`).
   Saving writes to the character's `SystemSheet` through `systemsService`, then refreshes the snapshot in the block.
4. **Reading mode** (`src/reader/bookHtml.ts`, `reader-web/main.ts`): the block renders as centred text lines
   (mock 1C), with no box and no buttons.
5. **Export** (`src/domain/exchange/compile.ts`, `renderText`, `renderDocx`, `renderPdf`, `renderBook`): one shared
   function, `panelAsText()`, turns the block into the same lines in every format.
6. **Tests:** round-trip the node in HTML; check the text the panel gives for each preset; check that an export
   contains the panel.

## Plan 2: the Class Awakening System

- **Groups:** Job (one at a time), Side Jobs, Skills, Talents, Titles. No stats.
- **Rank:** a `stages` track (the same kind Cultivation realms use), starting empty. The writer names the ranks, sets
  how many there are, and orders them (mock 2). Each rank can also have "requires" and "grants".
- **Where it goes:** `systemPresets.ts` is generated from Flutter and must not be edited by hand. So the new preset
  goes in a new file, `src/domain/systems/extraPresets.ts`, joined to the list in one place. The Flutter app is not
  touched.
- **Tests:** the preset loads; a sheet can hold a Job and a rank; ranks can be reordered.

## Plan 3: Save the novel to this phone

- Add "Save to this phone" next to today's share sheet (mock 3). It uses Android's folder picker
  (`expo-file-system` `StorageAccessFramework`), which is a built-in module, so nothing new needs to be installed.
- The writer picks a folder once and Scriptor remembers it in settings. Saving never overwrites a file: it adds
  "(2)" to the name instead.
- Formats: EPUB, PDF, DOCX, TXT. A full backup (.json) can be saved there too.
- Files: `src/data/files.ts` (`saveToFolder`), `src/ui/exchange/ManuscriptSheets.tsx`, `ExchangeScreen.tsx`.

## Order

Plan 2 first, because it is small and the panel needs it for testing. Then Plan 1 and Plan 3. After each step, test on
the device as described in the memory note.

## Decisions (owner, 2026-12-02)

1. **Snapshot:** a panel keeps what it showed at its chapter. A later change to the character does not change it.
   An edit made inside the panel still updates the sheet. Edit → "Update the panel" is the only way to pull in newer values (the owner kept
   this over a ⋮ "Refresh from sheet").
2. **Written format (reading mode and every export):** written in the style of Chinese web novels. Each line is in its
   own 【 】, left-aligned, as `Label: value`, in a fixed order. Lists are joined with ", ". An empty part is
   written as "None". A level is written as "(Lv.N)", and only where levels are on:
   ```
   【Status Panel】
   【Name: Kael Ashborne】
   【Rank: Silver Awakened】
   【Job: Ashblade Warden】
   【Side Jobs: None】
   【Skills: Cinder Step (Lv.3), Ember Guard (Lv.1)】
   【Talents: Iron Will】
   【Titles: Survivor of the Ash Trial】
   ```
   Order for the other Systems: Name → Level/Realm/Rank tracks → Class/Job → stats → resources → the remaining
   groups, in the System's own order. Only the parts the writer ticked are shown.
3. **Class Awakening starts with 5 example ranks:** Unawakened, Iron Awakened, Silver Awakened, Gold Awakened,
   Transcendent. All of them can be edited.
4. **Levels are optional:** Skills and Talents (and, by the same switch, any group) get a "Levels" switch. When it is
   on, each held item has a level. The switch is stored on the group (`SysGroup.leveled`), so the other Systems get
   it too.

Sources for item 2: translators' guidance that System lines stay in one consistent form
(noveltranslator.com/translate-image/guides/manhua-system-leveling), plus the common 【 】 practice in translated
Chinese system novels.
