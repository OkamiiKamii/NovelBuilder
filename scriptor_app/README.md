# Scriptor

Scriptor is the React Native rebuild of Novel Builder, written in TypeScript. The Flutter app in `../flutter_app` stays
as it is and is not replaced; this folder only adds the new app beside it.

**Platform: Android only, for now.** Phones and tablets. iPhone, Mac and Windows versions are not being built.

`FEATURES.md` lists everything the Flutter app does. It is the checklist for rebuilding the app piece by piece.

Scriptor must read and write the same `.novel.json` backup format (version 4) as the Flutter app, so a novel can move
between the two apps without losing anything. The file format keeps its existing names (`.novel.json`,
`.module.json`, `.novel-template.json`) so files made by either app open in the other.

## Rebuild status

| Phase | Items in FEATURES.md | State |
|---|---|---|
| 1: Storage and saving | 1–14 | Done (2026-11-16), see below |
| 2: App frame, Library and Settings, in the owner's design | 15–19, 35–70 (in part) and the new features | Done (2026-11-16); first install on the phone |
| 3a: Write — the contents and the chapter editor | 71–80, 85–86, 89–92, 96 and the word meter | Done (2026-11-17) |
| 3b-1: Write — the desk: settings, focus, lenses, Listen | 97–99, 102–105, 111 | Done (2026-11-17) |
| 3b-2: Write — the rest of the desk, history and drafts | 81–84, 87–88, 93–95, 100–101, 106–110, 112–118 | Done (2026-11-17), tested on the emulator |
| 3c: Write — goals, sprints, the reader, publishing | 119–134 | Done (2026-11-17), tested on the emulator |
| 4a: Organize — characters and relationships | 135–139, 149–150, 152, 154, 166–168, 171–174, 176–188, 194–200 | Done (2026-11-17), tested on the emulator |
| 4b: Organize — the cast's views, found in your pages, writing aids | 140–148, 151, 153, 155–165, 169–170, 175, 189–193 | Done (2026-11-17), tested on the emulator and the phone |
| 5a: Organize — World, categories and fields, templates, connections | 201–220 | Done (2026-11-17), tested on the emulator |
| 5b: Organize — genre modules | 221–227 | Done (2026-11-17), tested on the emulator |
| 5c: Organize — Systems and character progression (with the profile's Status tab) | 228–249, 175 | Done (2026-11-17), tested on the emulator |
| 6a: Organize — Plan: plot threads, the scene board, the timeline (with the story-time date editor) | 250–273 | Done (2026-11-17), tested on the emulator |
| 6b: Organize — Visualize: the workspace and its views, places and journeys, the knowledge graph | 274–305 | Done (2026-11-17), tested on the emulator |
| 7: Review and collaboration by file | 306–328 | Done (2026-11-17), tested on the emulator |
| 8: Analytics and keepsakes | 329–347 | Done (2026-11-17), tested on the emulator |
| 9: Import and export, search and the index, the tutorial, the shared behaviours; finishing | 348–369 | Done (2026-11-17), tested on the emulator |

**Finishing pass** (after phase 9), closing what earlier phases had left: a portrait's focal point, chosen on the
profile and kept in view wherever the portrait shows; relationship stages dated with the full story-time editor
(exact, approximate or relative); a date picker and number keyboards on number and date fields; connections on chapter
plans and plot threads; every "Read it there" opening the chapter with the words selected; a system message written
straight into the chapter through the editor (one Undo takes it back); cards dragged on the scene board (long-press,
with auto-scroll and Undo; the buttons stay); pinch to zoom on the knowledge graph, the ability tree and the maps;
and the tutorial reworded against Scriptor's own screens (88 lessons shown; 6 describe things Scriptor doesn't have
and stay hidden).

**Phase 9** finished the app. **Import & export** (Settings › Your data): export the manuscript as Word, PDF,
Markdown, plain text or a web page (Clean reader or Complete bible, what to include, the whole book or one part), import
a manuscript from .docx, .rtf, .txt or .md (split into chapters and scenes, previewed, all or nothing), export records
as CSV or JSON, export any Visualize view (PNG, PDF, JSON, CSV), and share and import templates. Word files are written
and read with no new library. **Search** (the magnifier in the Library, Write, Organize and Analytics): the whole novel
in four scopes, and "go anywhere"; a passage opens the chapter with the words selected, as do the "Read it there"
buttons. **The index of names** (Write › names) and the **tutorial** (the question mark): 91 lessons in 7 groups, worded
for Scriptor's places, opened on the lesson for the page in view, with your path and "show me on this page". The shared
behaviours were audited across the app: loading skeletons and standard states, a find box in long choosers, larger tap
targets, a missing confirmation and a typing bug fixed, and every button that waited for a later page now opens it.
**Long novels**: the whole-book readings are 2–5 times faster on a 300,000-word novel, the cast is no longer re-read on
every save, and the relationship map and the knowledge graph lay out in slices between frames; a performance test keeps
it so. The logic matches the Dart on every fixture (search, the index, the tutorial and import/export checked against
golden output from the real Dart and the original app's goldens).

What a second thread would still add: React Native runs plain JavaScript on one thread without a native add-on, which
Scriptor doesn't use. On a very long book the quiz, the Gazette and the trailer pause for a second or two while they read.

**Phase 8** built the Analytics area, in three tabs. **Progress**: the journal (days in a row, words against the
target as a page filling with ink, the projected finish), the length shelf, a year of writing, milestone seals, today,
this week and this month with their targets, net words per week, where the manuscript stands, deadlines, tasks and
the last 12 sessions. **Analytics**: observations stated as facts, writing output, sessions and streaks, the
manuscript's structure, character presence and plot threads, with charts and tables. **Keepsakes**: your best lines,
the book quiz, your book so far, the book fingerprint, the full jacket, the Gazette, postcards from your world, the
trailer, the sampler (a PDF made on the phone, with no PDF library: Scriptor's own writer, laid out exactly as the
Flutter app's, checked line by line against the real Dart), and the submission kit with its query letter. The logic
matches the Dart on every fixture (121 tests, plus the original app's analytics golden).

**Phase 7** built Review, as Organize's Review tab (the owner's choice of 2026-11-17), with the Flutter app's parts
and Proofreading: **All warnings** (every check's findings by severity and certainty, one at a time with decisions and
quick reasons, filters, and the "In good order" certificate), **Record check** (broken and nameless references,
values that don't fit, duplicates and merge with a restore point and Undo, the record-to-record rules), **Timeline
review**, **Canon** (statements with status and sources, retcons, possible contradictions), the **Continuity check**
(the manuscript read against tracked rules and the character profiles; it never changes the text) with its **tracked
rules**, **Proofreading**, **What depends on this**, and **Team and feedback** (collaboration by file: the roster,
review copies per role, the reviewer's workspace, feedback brought in with a preview, conversations, suggestions,
activity). **Secrets and knowledge** is a Visualize view, and canon and continuity marks now show on the timeline,
relationship map, plot lanes and knowledge graph. A review copy opened in Scriptor can't change the book: every save
is checked against the copy's role in the store itself. The logic matches the Dart on every fixture (166 tests:
golden output from the real Dart, and the original app's integrity, canon and collab goldens).

Fixed on the way: a parent loop in a damaged novel (two chapters each inside the other) made "which chapters are
inside this one" run forever, as the Dart does; it now takes each chapter once.

Left for later: "Read it there" opens the chapter without finding the sentence; the reviewer's workspace is one column
at every width; template sharing comes with Import and export.

**Phase 6b** built Visualize, as Organize's Visualize tab: the atlas of 17 views in groups (People, Time, The story,
The world, Numbers), any of them turned off per novel. Every view shares one frame: the view picker, filters by name
and by character, saved views, a picture to share, and the selected record's details with Open; filters and the
selection carry from view to view. The views: the drawn **timeline** with tracks and alternate histories, **story vs
reading order**, a **character's history**, the **plot board** lanes, **structure and pacing** with structural
markers, **character appearances** (cells can be recorded), **ability paths** (seen through a character at any
chapter), **records by kind** (as a table with CSV, on a timeline, on a map, by rank or holder), the **progression**
list, **charts** (each with a table and CSV), **places** (nested, with maps over a grid or a picture and pins),
**journeys** with travel checks, **factions** as of any point with a faction map, **ownership** chains, and the
**knowledge graph** (layers, folding, focus, shortest path, what it leaves out, and a list of every connection). The
relationship map (4a) is one of the plates. The logic matches the Dart on every fixture (188 tests: golden output from
the real Dart, and the original app's visualize, kinds, analytics, plot and timeline goldens).

Left for later: canon and continuity marks on the views and "Secrets and knowledge" (with Review); exporting a view
as data (with Import and export); pinch zoom and keyboard shortcuts (buttons zoom; drag pans).

**Phase 6a** built Plan, as Organize's Plan tab with the Flutter app's five parts: **Timeline** (the chronicle in story
order, grouped by year with "N years later" gaps and undated events apart; filters and a character's life path with
their age; events from chapters on an empty timeline; the event page: name, flexible dates (exact to the minute,
approximate, relative or undated), importance, place, length and end, statuses, threads, labels, factions, items and
lore, characters with their ages, the chapters that tell it and how, its checks, "At the same time", connections, and
delete with Undo), **Plot threads** (the loom: each thread a strand across the chapters with its developments, the
target and a frayed end when it goes quiet; search, filters and grouping; Worth a look; the questions your story asks;
the thread page with developments, and delete with Undo), **Scene board** (chapters in columns, or lanes on a phone,
with their scenes, thread chips and filters; moves and statuses with Undo of the last 20; and each chapter's plan:
objective, summary, labels, the dynamics, beats, who appears, web-serial notes), **Alternate histories** (What if…?
branches that keep only their differences, and comparing any two timelines) and **Calendar** (standard or the novel's
own, with four presets). Each event, thread, chapter plan and history also has a page of its own at the Flutter app's
`/plan/…` paths. The logic matches the Dart on every fixture (202 tests: golden output from the real Dart, and the
original app's plot and timeline goldens).

Left for later: the drawn timeline, the whole life history, plot lanes, story order beside reading order (with
Visualize); Review's timeline checks and "What depends on…?" (with Review); dragging cards on the board (buttons move
them meanwhile).

**Phase 5c** built Systems and character progression. Organize › Systems: the gallery (four presets, each with a live
example status window, or blank; your book's own system when its chapters read like one; levels in your pages), and a
system's page: one page of short sections, each with + Add; press a row to edit it in a pop-up. **Stats** and **Health &
energy** (formulas checked as they are typed); **Levels** and realms (numbered with a cap, points and an XP curve with
its preview, or named stages with requirements and what each grants); **Ranks** (one line; press it to open all the
ranks); the system's own groups (one at a time or many) with their items (rank, parent, requirements, changes, costs,
cooldown, affinity and evolution); **Tables**; and **Characters** (sheets for any character or entry). At the bottom,
**See it in your story**: the
live status window (game status, cultivation record, arcane ledger or threat dossier, shareable as a picture), the
climb, the face-off, the system speaks (messages in four bracket styles, copied), the ledger of numbers in the pages,
levels in the pages and names the system lacks. On a character: the **Status** tab (shown when the novel has systems;
the window, editable in place) and the **Progression** tab (their sheets with the experience log and points, the
progress tracker with its chart, and snapshots to log, edit and compare). The logic matches the Dart on every fixture
(207 tests, golden output from the real Dart and the original app's growth golden).

Left for later: writing a system message into the chapter (copy it meanwhile: the editor has no way to take text from
outside yet); "Read it there" opens the chapter without selecting the sentence; number boxes use the default keyboard.

**Phase 5b** built the genre modules, as two new Organize tabs after World: **Systems** (which says it comes in 5c)
and **Modules**. The Module Manager: the ten genre modules on a shelf (All, Enabled, Not enabled), turn one on (it adds
its categories and fields and makes no records) or off (it hides its tools and empty categories and deletes nothing),
update a newer built-in, "Made for your story" (up to two modules suggested from the book), the try-on preview of what
a module would add, and your own modules (made from this novel's categories and system, kept on this device, shared
and imported as `.module.json`). A module's workspace: the dashboard, Configure (names, which tools show and their order,
a log's stages) and its tools: registry, board, table, matrix, meters, log with its arc chart, calculator, ranks,
inventory, family tree and page links. The logic matches the Dart on every fixture (41 tests, golden output from the
real Dart, and the original app's own golden replayed step by step).

Where the Flutter app's messages say "the Codex", Scriptor's say World (`src/domain/modules/scriptorWords.ts`; the
golden test maps them back). The built-in modules' own field hints keep the Flutter app's wording.

Left for later: page links to parts not built yet (Systems, Visualize, Review) are shown and say they come later; the
ranks tool reads tracks without the Systems calculator (5c); module tools are always editable (no review copies yet).

**Phase 5a** built Organize → World. The World tab: New entry, the world charter on an empty world (a paragraph whose
blanks become the first linked entries), the category volumes, the world chart (places as islands with the places
inside them, what is linked on their shores, the rest adrift with "Where does X belong?"), search and tags, and the
encyclopedia filed A–Z with a letter bar. Found in your pages for the world ("Add as…", "Not an entry"). The entry
page: picture, name with Forge a name, category (moving keeps every value), summary, description, the category's
fields with their checks, fields just for this entry, tags, notes, related entries with wording and canon status,
where it figures, every connection, and delete with a restore point and Undo. Categories & fields: categories and
their fields of 10 types with rules, archive and restore, the knowledge graph switch, what each view reads, the 8
category presets and 4 world presets, and templates saved on this device. The connections panel (24 two-sided kinds
or your own, five statuses) is on entries and on a character's Overview. The logic matches the Dart on every fixture
(81 tests, golden output from the real Dart, including a 172-entry world for the chart's packing).

Left for later: connections on chapters, events and threads (with their pages in Plan), date and number pickers in
fields (they are text boxes meanwhile), hover lighting on the chart (phones have no pointer).

**Phase 4b** finished the cast. Above it: the playbill for an empty cast ("Raise the curtain" makes them with their
ties), the empty chairs round a small cast's lead, and the cast photograph. The cast list for the book (by faction,
part or one list; as they appear or by name), put in the book's matter or copied. Twelve ways to see the cast, chosen
from "Ways to see your cast" and remembered on this device: cards, list, roll call (written in place), names (the
alphabet board, look-alikes, free letters, Forge a name), ties, stakes, compass, orbit, eyes, entrances, table read
(read aloud, a voice each) and arcs. "From your pages" under the cast: together on the page, the cast checked,
waiting for a name, names in your manuscript. On a profile: the cameo drawn from their looks (and Draw their face),
the interview, This or that, the name forge, their journal, Write them in, the shareable card with a line they say,
and three boxes read from the book (their voice, in their own words, checked against your pages). The page readings
match the Dart on every fixture novel (97 tests, golden output from the real Dart).

One fix worth knowing: Hermes (the phone's JavaScript engine) hung on an endless `for (;;)` bisection in the easing
curves that runs fine in Node, freezing the app when the orbit rose. The loop is now counted (it settles well within
64 halvings), and the results are the same.

Left for later: the Status tab (#175, with Systems), "Read it there" selecting the sentence (it opens the chapter),
the portrait crop, and the full story-time date editor (with the timeline in Plan).

**Phase 4a** built Organize (Characters first; World, Plan and Visualize say which phase brings them) on a port of
the Flutter app's whole model layer (records, the story model, connections, what a delete takes with it, codex
changes, dates and the two orders of a story: 65 tests, 0 differences from the Dart's own output across about
216,000 values). On it: the character library (search, sort, filters, role tabs, cards or a list, My order), New
character with "write them in a line", the profile (portrait, identity edited in place, figures, previous and next,
find, sections and fields with suggestions, layouts and templates, Overview, Relationships, Details, Secrets, Notes,
History, archive, delete with a restore point and Undo), and relationships (the page with every stage and its editor,
record a change, swap, types and tracked attributes, the map with its filters, zoom, selection, list and first tie).
The characters and relationships logic matches the Dart on every fixture (109 and 48 tests, with change scripts of
104 and 100 steps compared step by step).

**Phase 3c** finished Write: the word meter with today's goal ring and this week's goal; "How much a day?" goals
(kept in the novel's `goals`, as the Flutter app keeps them); writing sprints (the best kept on this device); the day
book's Set a daily goal and Share today's page (a 1080 × 1350 picture through the share sheet); Read as a book
(standard novel, ebook or web serial, a page at a time or scrolling, with the place remembered on this device and
"N% · about M minutes left"); the reader's look (six typefaces, size, spacing, line length, paragraphs, justification,
white, sepia, dark or custom colours with their contrast); Book details (dedication, epigraph, copyright, cast list,
acknowledgements, about the author, the mark between scenes); and Publish: an EPUB 3 ebook, every chapter of a web
serial in a zip, or one chapter saved or copied, as a web page, Markdown or plain text, with what the file will hold
shown first. The reader's pages are reader-web/, built with the editor's by `npm run build:pages`. The book, its look
and the publishing outputs were ported from the Dart with their tests and checked against the Dart's own output (677
outputs, the same text; the zip bytes differ only in compression). Added `fflate`, `react-native-view-shot` and
`expo-clipboard`.

Left for later: the worldbuilding appendix of the full book export (with Organize), and the device frame preview,
which shows on tablets only.

**Phase 3b-2** finished the writing desk: version history (compare any version paragraph by paragraph, restore, save
a named one) and alternate drafts; the chapter switcher; the chapter's end (what comes next, or Begin the next chapter,
and the author's name at the end of the book) with a note for next time; the first page of an empty chapter; Stuck?
nudges; the margin; rhythm; time-lapse; today's ink; the chapter spine; atmosphere; title ideas; the In this chapter
strip; name keys and the at-a-glance card in the ink tray over the keyboard; on wide screens the desk's tools as icons
and the page as paper on a desk; and in the contents the day book, the road to the draft, gaps to fill and the
storyboard. The pure logic was ported from the Dart with its tests (test/desk, test/manuscript) and checked against
the Dart originals' output. Added `react-native-svg` (the day book's ink, the road, later the Analytics charts) and
ESLint (`npx eslint src editor-web test tool`: no errors; the React Compiler rules are warnings, as Scriptor does not
use the compiler).

Left for the phases they belong to:
- The day book's Set a daily goal and Share today's page, with goals (3c and Analytics).
- The import and export menu in the contents (#84), with the reader and exchange phases.
- The at-a-glance card's ties ("Kai's sister") and real faces, with relationships and portraits in Organize; until
  then a face is the initials in the person's colour, and Plan this chapter says plans come with Organize.
- Hardware-keyboard shortcuts (#97).
- Opening a gap or Carry on puts the caret in place, but Android does not raise the keyboard until the page is tapped.

**Phase 3a** built the editor on the original web app's own editor, TipTap, with the same set-up (editor-web/), run in
a WebView from a page bundled into the app (`npm run build:editor`), with the app's fonts and no network. Every chapter
of the Flutter app's fixtures comes back from it unchanged (test/editorSchema.test.ts); a chapter it cannot reproduce
exactly opens read-only with the reason, so no formatting is lost. Ported `ManuscriptService` (saving with revisions
and conflict protection, history copies, crash copies, the writing log) and the outline operations (add, rename,
status, move, reorder, duplicate, split, merge, delete with Undo).

**Phase 2** built:
- The System Monolith frame of the mock-ups: five areas, a bottom bar on phones, a rail with the writer's rank on
  tablets.
- The shared building blocks: panels, gold buttons, chips, progress bars, sheets, toasts with Undo, hold-to-delete.
- The Library: search, status filters, sort, cards or a list, the New Novel / Import / Backup / Templates tiles,
  Collections (Favorites, My Drafts, Completed, On Hold, your own), Library Overview, Quick Actions, Recent Activity
  (since 2026-11-19 in each novel's Analytics, and the Library shows no area bar).
- Every novel action: create (with chapter one), edit details, cover picture, favorite, add to collection, duplicate,
  archive, save a backup, delete with a restore point and Undo, start writing, import a backup as a copy or in place.
- Settings: appearance, the writer's rank and how it is earned, restore points, the sample novel, your data.

The Flutter app's other Library looks (shelves by stage, the bookcase, the book-opening animation, the idea file) are
replaced by the owner's mock-up layout. Write, Organize and Analytics show what they will hold until their phases.

**Phase 1** ported `flutter_app/lib/shared/data` and `shared/domain/snapshot` to `src/data` and `src/domain`:
- The SQLite library (same schema, WAL, `synchronous = FULL`, refusing a newer library, a copy before upgrading).
- The novel store, autosave with retries, crash-recovery drafts, restore points and backups.
- The `.novel.json` reader and writer with its upgrades, and novel copies with fresh ids.
- The sample novel on first start, the remembered open novel, flushing saves when the app goes to the background, the
  in-memory error log, a fallback for a part of a screen that fails, and read-aloud over the device's voice.

Checked by 77 tests, including every `.novel.json` fixture of the Flutter app: Scriptor writes exactly what the Flutter
app writes (`test/golden/flutter-roundtrip`, made by the Flutter app itself).

Everything listed for later phases here is now built: the recovery banner, Settings' restore points and Listen (3b), the
review-copy guard (7), the import preview's missing references (9), and whole-book work kept off the screen (9).

## Stack

| What | Value |
|---|---|
| Framework | Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 |
| Storage | expo-sqlite (synchronous API), expo-file-system; ids from expo-crypto; read-aloud by expo-speech |
| Look | System Monolith (`DESIGN.md`, `src/ui/theme.ts`); fonts bundled with expo-font |
| Tests | Jest (jest-expo), the storage code run against Node's built-in SQLite (`test/nodeSql.ts`) |
| App ID | `com.scriptor.app`, so it installs **beside** Novel Builder (`com.novelbuilder.flutter`) and never touches its library |
| Builds | On this computer only, with Gradle. No EAS, no Expo account, nothing uploaded |
| Native folder | `android/` is generated from `app.json` by `expo prebuild` and is not kept in git; never edit it by hand |

## Building and running

Needs:
- Node.js;
- JDK 17 (`%USERPROFILE%\.jdks\jbr-17.0.14`);
- the Android SDK (`%LOCALAPPDATA%\Android\Sdk`), with CMake 3.31.6 installed in it (`sdkmanager "cmake/3.31.6"`);
- **Windows long paths turned on** (`LongPathsEnabled = 1`, set on this PC 2026-11-16).

The last two are because native C++ parts of React Native packages make file paths longer than 260 characters, and only
CMake 3.31.6's Ninja can use long paths. The script sets `JAVA_HOME` and `ANDROID_HOME` for its own commands only, and
points Gradle at that CMake. Run it from Git Bash:

```sh
npm install                 # once, and after package.json changes
tool/android.sh check       # typecheck, tests and Expo's project checks
tool/android.sh debug       # build a debug APK -> build/Scriptor-debug.apk (loads its code from `npx expo start`)
tool/android.sh preview     # build a self-contained APK -> build/Scriptor-preview.apk (debug key: emulator only)
tool/android.sh emulator    # build the preview, start the emulator (AVD NovelBuilder_Pixel), install and open it
```

Add packages with `npx expo install <package>` (not `npm install <package>`), so versions match the Expo SDK.

### On the phone

```sh
tool/android.sh phone           # build/Scriptor.apk, signed with the author's key in ../signing (read, never copied)
tool/android.sh install-phone   # install it on the one connected, unlocked phone
```

`install-phone` only ever updates (`adb install -r`), never uninstalls, and refuses when the build's signature differs
from the one installed: an app signed with another key could only be installed by uninstalling, which would delete
Scriptor's library. Scriptor (`com.scriptor.app`) and Novel Builder (`com.novelbuilder.flutter`) are separate apps
with separate libraries; installing one never touches the other. The phone build is signed with the same key as Novel
Builder (certificate SHA-256 `0d271125…3383`).
