# Plan: Scriptor's lint warnings to zero, and kept there

Status: **on hold, not started**. The owner will come back to it. Written 2026-11-24, when `npx expo lint` reported
0 errors and 143 warnings (commit `b4144e0`).

To pick it up: say "continue the warnings plan". First answer the two questions at the end, then do one step at a time,
with the owner's okay between steps.

## Are they a risk?

No. They are notes from the code checker, not errors. The app builds and runs the same with them, and none of them
touches stored novels. The plan is worth doing so that a new warning that matters can't hide in a long list, and so
Scriptor is ready if React Compiler is ever switched on.

| Count | Kind | Risk today |
|---|---|---|
| 60 | "Cannot access refs during render" (mostly `useRef(new Animated.Value(…)).current`) | None. A React Compiler rule, and Scriptor does not use React Compiler. |
| 15 + 6 | "This value cannot be modified" and "Cannot call impure function during render" | None, for the same reason. |
| 28 | "Calling setState synchronously within an effect" | Very small: one extra redraw, at worst a one-frame flicker. |
| 17 | `react-hooks/exhaustive-deps` | Small: a screen could keep showing an old value until something else refreshes it. Many are marked on purpose. |
| about 17 | Style (`import/first`, `no-unused-vars`, `array-type`, `no-redeclare`, unused eslint-disable notes) | None. |

Where they are: Write about 47, Organize about 32, Plan 15, Reader 14, Visualize 10, everything else about 25.
Run `npx expo lint` for the live list. The numbers will have moved since this was written.

## Steps

Follow `.claude/PARALLEL_DEV.md`. Every brief names the agent's linked skill: **none** for `scriptor-ui-dev` and
`scriptor-feature-dev` on clean-up work, and **ponytail-review** for `scriptor-qa`. After each step: typecheck, Jest,
lint, a `scriptor-qa` review, and an emulator check of the screens touched.

1. **Tidy-ups (about 17).** `scriptor-ui-dev`. Import order, unused names, array syntax, the redeclared name, and
   leftover eslint-disable notes. Nothing visible changes.
2. **Possible stale values (17 `exhaustive-deps`).** `scriptor-ui-dev` and `scriptor-feature-dev`. Fix each so the
   screen always uses the current value. Where leaving it is deliberate, keep it with a one-line reason.
3. **Extra redraws (28 setState-in-effect).** Up to three `scriptor-ui-dev` agents at once, split by area. Work the
   value out directly instead of setting it after drawing.
4. **React Compiler rules (81).** Up to three `scriptor-ui-dev` agents at once, split as Write · Organize ·
   Plan/Reader/Visualize. Rewrite animations and clock reads the way the rules expect. Animations must look and feel
   the same, so device-test Write's editor and keyboard, the boards, the reader and the charts.
5. **Keep it at zero.** The coordinator makes `tool/android.sh check` fail when lint reports any warning
   (`--max-warnings 0`). This changes a project tool, so it needs the owner's okay.

## Open questions (ask these before starting)

1. All four steps, or only Steps 2 and 3 (the 45 warnings with any real effect)? The recommendation is all four, in
   this order, with an okay between steps.
2. Step 5, the zero-warnings guard: yes or no? The recommendation is yes.
