# Parallel development for Scriptor iOS (main session only)

The main session coordinates. Agents never start other agents.

## The team

| Agent | Area | Model |
|---|---|---|
| `scriptor-architect` | Storage, app shell, WKWebView bridge, project.yml, extensions setup, tool/parity | opus |
| `scriptor-feature-dev` | Porting `src/domain` → `ScriptorCore/Domain` + tests + parity tests | sonnet |
| `scriptor-ui-dev` | SwiftUI screens, theme, widget views, accessibility | sonnet |
| `scriptor-perf` | Measured speed fixes, perf tests | sonnet |
| `scriptor-qa` | Read-only review, runs the checks | opus |

## Skills per agent

| Agent | Skill in the brief |
|---|---|
| architect | `ponytail` |
| feature-dev | none |
| ui-dev | `ponytail`; `frontend-design` / `impeccable` only for new visual design |
| perf | `ponytail-audit` |
| qa | `ponytail-review` |

## Hot files (one holder at a time, usually the architect)
`project.yml`, `Package.swift`, `App/ScriptorApp.swift`, `Storage/Schema.swift`, `App/Theme/*`, `App/Web/Bridge.swift`.

## When to delegate
- Small or single-file tasks: do them directly.
- A phase from `PLAN.md` usually splits well: the architect does the storage/bridge part, feature-dev ports the
  domain modules, ui-dev builds the screens against a stub, then the architect joins them.
- At most four implementation agents at once, launched together.

## Before any change
1. `git status`; never overwrite uncommitted work.
2. Decide the files each agent may edit. No file in two briefs.
3. Name the Android files each piece ports, and the mock-up it must match.

## Brief template
```
Goal: <one sentence>
Ports: ../scriptor_app/<files>, FEATURES.md items <n–m>
Mock-up: docs/mockups/<Screen>.dc.html (UI only)
You may edit: <exact paths>
You may create: <exact paths> (check they are free first)
Skill: <name or none>
Done when: <tests / parity files / previews>
```

## Integration
1. Read every report; check no agent touched files outside its brief (`git status`).
2. Run `swift test` yourself (and the xcodebuild build on macOS).
3. Send `scriptor-qa` the list of changed files and the Android files they port. Fix **block** and **fix** items,
   then re-run QA if the fixes were not trivial.

## Device checks (main session only, on macOS, one step at a time)
- Simulator first (iPhone 16 Pro Max), then the real iPhone.
- Install over the top. **Never delete the app or erase the phone**: that deletes the owner's library.
- Save a backup to Files before installing a build that touches storage.

## Final report to the owner
What changed, checks and results, QA verdict, what was tested on a device (or that it was not), open questions.
