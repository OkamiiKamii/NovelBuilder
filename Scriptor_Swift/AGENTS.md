Scriptor for iPhone: a native Swift/SwiftUI rebuild of `../scriptor_app` (the Android app, which stays the
reference). Read `PLAN.md` first.

## Do not trust your training data

Swift, SwiftUI and the iOS SDK change every year. Before using an API, check Apple's current documentation
(developer.apple.com/documentation) for its availability on the deployment target (iOS 18). Prefer Observation
(`@Observable`) over `ObservableObject`, Swift Testing (`@Test`) over XCTest for new tests, and structured concurrency.

## Commands

```bash
cd Packages/ScriptorCore && swift build && swift test     # works on Windows and macOS
xcodegen generate                                          # macOS: regenerate Scriptor.xcodeproj from project.yml
xcodebuild -scheme Scriptor -destination 'platform=iOS Simulator,name=iPhone 16 Pro Max' build test   # macOS
node tool/parity/golden.mjs                                # regenerate golden files from ../scriptor_app
```

Run `swift test` (and on macOS the xcodebuild build) before declaring any task done.

## Rules

- Never delete anything without permission: move it to `Safe_to_delete` on the desktop.
- Check a path is free before creating a file; Write overwrites silently.
- Never edit `*.xcodeproj` by hand; change `project.yml`.
- `ScriptorCore` imports Foundation only (plus SQLite3). No UIKit/SwiftUI there. On Windows it uses the bundled SQLite source in `Sources/CSQLite` (never edit it; it is the official sqlite.org file).
- After changing anything the Android code also does, run `node tool/parity/golden.mjs` and keep the parity tests passing.
- The database schema and `.novel.json` v4 must stay identical to Android. Schema changes need the owner's yes.
- Widgets and other extensions never open the library database; they read the App Group summary file.
- No third-party packages without the owner's yes. No AI features, no games, no cloud, no accounts.
- Never write into `../scriptor_app`; read it only.
- Never delete the app from the iPhone or erase it; the library lives inside the app.
- Commit and push only when the owner asks.

## Parallel development

The main session coordinates the agents in `.claude/agents/` following `.claude/PARALLEL_DEV.md`.
