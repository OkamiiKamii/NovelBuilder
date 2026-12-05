# Scriptor for iPhone: the Swift rebuild plan

Goal: rebuild Scriptor (today in `../scriptor_app`, Expo/React Native, Android) as a native iOS app in Swift and
SwiftUI, aimed at the iPhone 16 Pro Max (440×956 pt). The Android app is the reference: every one of the 401 items
in `../scriptor_app/FEATURES.md` gets a Swift version, and a novel must move between the two apps without loss.

Mock-ups: https://claude.ai/artifact/N1Z1821obJUM7XnUer2mgG (local copies in `docs/mockups/`).
Reference copies (frozen 2026-12-04, Android paused): `docs/reference/FEATURES.md` (every feature, numbered 1–401,
with its full description) and `docs/reference/DESIGN.md` (colours, type, shapes, motion). This plan summarises them;
when they disagree, FEATURES.md wins.

## What we are building

**Scriptor** is a private, offline writing studio for novelists, with a special strength in progression fantasy
(LitRPG, cultivation, system novels). One app holds the whole book: the manuscript, the cast, the world, the magic or
level system, the plot, the timeline, checks for mistakes, and the writer's progress.

### Promises the app keeps (apply to every screen)
- **Offline only.** No account, no cloud, no network requests, no AI. Nothing leaves the phone unless the writer shares
  a file.
- **Nothing is ever lost.** No Save button: every change saves itself about 600 ms after typing stops, in one SQLite
  transaction (WAL, synchronous=FULL). Crash-recovery drafts, restore points before risky changes, Undo after deletes.
  Fields this version does not know are kept untouched.
- **One file format.** Novels are backed up and moved as `.novel.json` (version 4). A backup made on Android opens
  on the iPhone and back, unchanged.
- **Checks never "fix" the writer's text on their own**; they point and the writer decides.
- **Interface words are short, plain and friendly.** Accessible: Dynamic Type, VoiceOver labels, 44 pt touch targets,
  reduced motion respected.

### The look (System Monolith, `docs/reference/DESIGN.md`)
A dark "system window" look from the owner's mock-ups: near-black ground (#0A0B0E) with a blue glow in the top
corner, dark blue-edged cards, gold (#F3B63A) for actions and highlights, sky blue (#38BDF8) for system panels.
Cinzel for titles, Outfit for the interface, Merriweather for book text, JetBrains Mono for numbers. Chapters are
written on a warm paper page. On iPhone: the standard tab bar, sheets that slide up, swipe actions, large titles.

### The five areas (tab bar)

**1. Library** (outside a novel; FEATURES.md §4, items 42–64). The shelf of novels.
- Pick up where you left off (the last novel and chapter, one tap to continue), library totals.
- Shelves by stage and collections: Favorites, My Drafts, Completed, On Hold, the writer's own collections.
- Covers and spines views, search, filter and sort.
- Create a novel (quick title page or the full form), start from another novel's setup or a worldbuilding template,
  cover picture.
- Ideas: jot an idea, the idea file, draw an idea, turn an idea into a novel.
- Edit, pin, archive, duplicate, delete (with a restore point), export a backup, import a backup with a preview first,
  add the sample novel "The Drowned Road" again.

**2. Write** (§6–11, items 72–134). Where the book is written.
- *Contents* (§6): parts, chapters and scenes; add, rename, move, reorder, duplicate, merge, split; chapter status
  (idea, draft, revised, done); delete with Undo; storyboard and card views; a chapter switcher.
- *The editor* (§7): a rich-text chapter page (bold, italic, headings, scene breaks, comments, status panels), chapter
  heading and title ideas, autosave with save-conflict protection, find and replace, link words to a character or
  world entry, name autocomplete, "at a glance" and "in this chapter" strips, writing settings, set like a book.
  Built by reusing the Android web editor inside the app (decision 5).
- *The desk* (§8): the margin for notes, focus mode with typewriter scrolling, red pencil, voices, Listen (read aloud),
  rhythm, time-lapse, atmosphere, today's ink, chapter spine, gaps to write past, "stuck?" nudges, the first page of an
  empty chapter, chapter end, a note for next time.
- *History* (§9): version history and alternate drafts of a chapter.
- *Goals* (§10): word meter, writing log, daily and weekly goals, sprints, the day book, the road to the draft.
- *Reading and publishing* (§11): read the book like an e-book (pages or scroll, bookmark, appearance), front and back
  matter, scene-break mark, publish an EPUB or a web serial.

**3. Organize** (§12–31). Everything about the story that is not the text. Tabs: Characters, World, Systems, Plan,
Visualize (and Modules).
- *Characters* (§12–18, items 135–200): the cast list with search, sort, filter and role tabs; names found in your
  pages that are not in the cast yet; creating a character (casting call, name forge); 12 ways to see the cast (cards,
  ties matrix, orbit, point of view, entrances, arcs and more); **the Vault**, each character's profile (portrait,
  status window, overview, relationships, where they appear, their voice, details, secrets, notes, history); writing
  aids (interview, this or that, journal); relationships that change over the story, with a map.
- *World* (§19–21, items 201–220): an encyclopedia of places, items, lore, factions and more (ten built-in types plus
  the writer's own), entry pages, related entries, "where it figures" in the manuscript, custom categories and fields,
  templates, connections between any two records.
- *Modules* (§22, items 221–227): genre packs (switch on, try on, configure, make your own).
- *Systems* (§23–24, items 228–249 and 370–401): progression blueprints: attributes and resources, a formula
  language, levels and realms, classes and skills, tables, the **status window**, stat boosts by rank, skills that
  switch on and off, the system's voice, the ledger that keeps numbers consistent across chapters, presets such as
  Leveling Job and Class Awakening. On a character: system sheets, experience log, progress, snapshots. In a chapter:
  **Status Panels** that show a character's current stats and update in place.
- *Plan* (§25–27, items 250–273): plot threads as a loom, the questions your story asks, a scene board with cards and
  beats, chapter plans, the timeline with flexible dates, events from chapters, a story calendar, alternate histories.
- *Visualize* (§28–31, items 274–305): a grid of views: timeline tracks, story vs reading order, character history,
  plot lanes, pacing, appearances, skill trees, charts, the relationship map, secrets and knowledge, places and maps,
  journeys with travel checks, factions, ownership, and a knowledge graph.

**4. Analytics** (§32–35, items 306–347). How the book and the writer are doing. Tabs: Progress, Numbers, Keepsakes
(and Review).
- *Today, goals and deadlines*: words today, streak, the road to the draft, deadlines with the pace needed, writer
  rank (F to SSS) and level earned from writing, recent activity.
- *Numbers*: one question at a time (which chapters are longest, who appears most, how the pace changes).
- *Review* (§32): all warnings in one place, one at a time, with filters; record checks, duplicates and merge,
  timeline review, canon, possible contradictions, continuity, proofreading, "what depends on this".
- *Collaboration by file* (§33): make a review copy, a reviewer works on it, feedback comes back as a file with
  conversations and suggestions. No live sync.
- *Keepsakes* (§35): your best lines, a book quiz, the book's fingerprint, a full jacket, the Gazette, postcards from
  your world, a trailer, a sampler, a submission kit; all shareable as pictures.

**5. Settings** (§5, items 65–71; plus 395–401). Grouped: this novel (book details, save a backup, close), writing and
reminders (goals, daily nudge), appearance, backups and restore points, import and export, tutorial, privacy.

### Everywhere
- *Import and export* (§36): manuscript to and from Word, PDF, EPUB and text; records, views and templates by file.
  On iPhone: the Files app, AirDrop and the share sheet, plus "Save to this phone" to a remembered folder.
- *Search and help* (§37): search the whole novel, go anywhere, the index, the tutorial and "show me on this page".
- *Shared behaviours* (§38): hold to confirm, toasts with Undo, loading skeletons, standard empty and error states,
  long-list choosers, accessibility, shareable pictures.
- *App frame* (§1–3, items 1–41): opening the library safely, the sample novel, autosave, drafts, restore points,
  remembering the open novel, the save-status pill, the five-area navigation, themes and book typefaces.

### iPhone-only additions (phase 10)
Home-screen widgets (today's goal, keep writing), a Control Center button and lock-screen widgets for quick writing,
home-screen quick actions, Siri and Shortcuts actions (App Intents), local reminders. Each one reads a small summary
file and never opens the library.

### Not being built (owner's choice)
Cloud sync, accounts, AI, live collaboration, a template marketplace, a paid tier, games. iPad layouts (for now).

## 1. Before anything: what is needed

| Need | Why | Status |
|---|---|---|
| A Mac with Xcode 26 | iOS apps can only be built, signed and installed from macOS. | The owner has one |
| Apple ID | Free ID: the app runs for 7 days, then is re-run from Xcode | Free ID chosen |
| iPhone 16 Pro Max in Developer Mode | For device testing | Later |

What can be done on Windows now: the whole `ScriptorCore` package (storage, models, domain logic, import/export)
builds and tests with the Swift toolchain for Windows. Screens need the Mac.

No cloud build services (no Xcode Cloud, no rented Macs): the code stays on the owner's machines, as with Android.

## 2. Architecture

```
Scriptor_Swift/
  project.yml              XcodeGen spec; the .xcodeproj is generated, never edited by hand
  Packages/ScriptorCore/   pure Swift: no UIKit, no SwiftUI; builds on Windows and macOS
    Sources/ScriptorCore/
      Storage/             SQLite3 wrapper, schema, migrations, restore points, drafts
      Model/               Novel, Chapter, Character, … (Codable, matches .novel.json v4)
      Domain/              one folder per area, mirroring ../scriptor_app/src/domain
      Exchange/            .novel.json, Word, EPUB, PDF, text
    Tests/ScriptorCoreTests/
  App/                     the SwiftUI app target
    ScriptorApp.swift
    Theme/                 colours, fonts, spacing (System Monolith, from DESIGN.md)
    Library/ Write/ Organize/ Analytics/ Settings/ Shared/
    Web/                   WKWebView host for the editor and reader pages
    Resources/             fonts, editor-web and reader-web bundles
  Widgets/                 WidgetKit extension + Control Center control
  tool/                    parity scripts, bundle copy, build helpers
  docs/                    mock-ups, plans
```

Choices:

- **SwiftUI, Swift 6 strict concurrency, minimum iOS 18.** Observation (`@Observable`) for state; no third-party UI
  libraries.
- **Storage: the system SQLite3** through a thin wrapper in ScriptorCore, with the **same tables as Android**
  (meta, novels, records, settings, drafts, restore_points) and WAL. One connection, owned by one actor. No GRDB or Core Data, so the format
  stays identical to Android and there are no dependencies.
- **Editor and reader: reuse the web pages.** `editor-web` (Tiptap) and `reader-web` are copied as built bundles
  into `App/Resources` and hosted in a `WKWebView` with the same message bridge. This keeps status panels, scene
  breaks, comments and all marks working on day one. A native TextKit 2 editor can be studied later (open question).
- **No dependencies by default.** Any Swift package needs the owner's yes.

## 3. Android → iOS mapping

| Android | iOS |
|---|---|
| Expo Router tabs | `TabView` with 5 tabs (Library, Write, Organize, Analytics, Settings) |
| Bottom sheets | `.sheet` with detents |
| expo-sqlite | SQLite3 wrapper (same schema) |
| WebView editor | WKWebView + `WKScriptMessageHandler` |
| Home-screen widget | WidgetKit (small: today's goal; medium: keep writing) |
| Quick Settings tile | Control Center control (iOS 18 ControlWidget) |
| App shortcuts | Home-screen quick actions + App Intents |
| Notifications / reminders | UserNotifications, local only |
| Listen (text to speech) | AVSpeechSynthesizer |
| Save to this phone (folder) | `fileExporter` + a security-scoped bookmark for the chosen folder |
| Share | `ShareLink` |
| Import a file | `fileImporter`, plus “Open in Scriptor” for `.novel.json` |
| Haptics | `sensoryFeedback` |
| Fonts | Outfit, Merriweather, Cinzel, JetBrains Mono bundled via `UIAppFonts` |

**Data-safety rule carried over:** the widget and the control never open the library database. The app writes a
small JSON summary into the App Group container; extensions only read that.

## 4. Proving it matches Android: parity tests

1. `tool/parity/` holds sample novels (built from `../scriptor_app/test/fixtures.ts` and the sample novel, saved as `.novel.json` in `tool/parity/cases/`) and a Node script that runs the
   TypeScript domain over them and writes expected JSON (`golden/*.json`). The script reads `../scriptor_app` and
   never writes there.
2. Swift tests in ScriptorCore load the same fixtures and compare against the golden files: word counts, analytics,
   status panel lines, exports, import round-trips.
3. Round-trip rule: Android `.novel.json` → iOS → `.novel.json` must give back the same data.

## 5. Phases

Each phase ends with tests passing, the QA agent's review, and (once a Mac exists) a check on the iPhone.

| # | Phase | FEATURES.md | Done when |
|---|---|---|---|
| 0 | Setup: folders, XcodeGen, ScriptorCore package, theme, fonts, parity harness | — | Empty app opens with the tab bar; `swift test` runs. **Windows half done 2026-12-04** (countWords parity passes); Mac steps in `docs/phase0-mac.md` |
| 1 | Storage: schema, autosave, drafts, restore points, backups, `.novel.json` v4 | 1–14 | An Android backup opens and saves back unchanged. **Core done on Windows 2026-12-04**: 14 novels round-trip and copy byte for byte like Android; a library file written by Android opens. Left for the app (phase 2): opening the library on launch with Try again (#1), the save pill (#6), saving when the app goes to the background (#7), Listen (#13), Settings text (#14). Review-copy permissions wait for phase 7 (read-only until then) |
| 2 | Frame, Library, Settings | 15–71 | Library mock-up matches; novels create, open, close |
| 3 | Write: editor bridge, contents, editor, desk, history, goals, reader | 72–134 | Write a chapter, autosave, reopen |
| 4 | Characters, the Vault, relationships | 135–200 | Vault mock-up matches |
| 5 | World, modules, Systems, progression, status panels | 201–249 (items 370–401 are additions spread over every area; each is built with its own area) | Panel mock-up matches; panel updates write into the chapter |
| 6 | Plan and Visualize | 250–305 | Scene board and timeline work on the phone |
| 7 | Review and collaboration | 306–328 | Warnings match Android on the sample novels |
| 8 | Analytics and keepsakes | 329–347 | Analytics mock-up matches |
| 9 | Import/export, search, tutorial, shared behaviours | 348–369 | Word/EPUB/PDF exports pass parity |
| 10 | iOS extras: widgets, Control Center, quick actions, Dynamic Type, VoiceOver, polish | — | Widgets mock-up matches |

Phase 0 and the ScriptorCore half of phases 1, 3–9 can start on Windows. Screens wait for the Mac.

## 6. Device safety on the iPhone

Same spirit as Android: **the library is precious.**

- Never delete the app from the iPhone and never “erase content”. Deleting an iOS app deletes its data.
- Update by installing over the top with the same bundle id (`com.scriptor.app` or the owner's choice) and the same
  team.
- Before risky updates, Settings → Save a backup to Files.
- Agents never run simulator or device commands; device testing is the main session's job.

## 7. Decisions (owner, 2026-12-04)

1. **Mac:** the owner has a Mac with Xcode. Screens and device testing happen there; ScriptorCore can also be worked
   on from Windows.
2. **Free Apple ID.** Consequences:
   - The installed app expires after 7 days. Re-run it from Xcode before then. Reinstalling over the top keeps the
     library; never delete the app.
   - Free teams have limits on app IDs and capabilities. Phase 0 must check that the widget extension and App Group
     can be signed with a free team. If not, the widgets and Control Center control (phase 10) wait until a paid
     account, and the app works without them.
   - No TestFlight.
3. **Minimum iOS 18.**
4. **iPhone only** for now (no iPad layouts; the target is set to iPhone in `project.yml`).
5. **Writing page: reuse the Android web editor** inside the app (option A, recommended; the owner may change this).
   A native editor is out of scope.
6. **The Android app is frozen** while this is built, so the feature list is fixed at FEATURES.md as it is today.
