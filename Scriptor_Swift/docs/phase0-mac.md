# Phase 0 on the Mac

Copy the whole `Novel Builder` folder to the Mac (or pull the git branch once it is committed). `Scriptor_Swift` reads
`../scriptor_app` for the parity script, so keep both folders side by side.

## 1. First build (simulator)
1. Install XcodeGen: `brew install xcodegen` (Homebrew: https://brew.sh).
2. In Terminal: `cd "Novel Builder/Scriptor_Swift" && xcodegen generate`
3. Open `Scriptor.xcodeproj`. Choose the **iPhone 16 Pro Max** simulator, press ▶.
4. You should see the dark screen, “Library” in Cinzel, a gold “COMING IN PHASE 2” card, and five tabs.
5. Tests: Product › Test (⌘U), or in Terminal `cd Packages/ScriptorCore && swift test`.

## 2. Signing with the free Apple ID
1. Xcode › Settings › Accounts › + › Apple ID.
2. Select the Scriptor target › Signing & Capabilities › Team: “(Your name) (Personal Team)”.
3. If it says the bundle id is not available, change `PRODUCT_BUNDLE_IDENTIFIER` in `project.yml` (for example
   `com.scriptor.app.<something-yours>`), run `xcodegen generate` again. Pick it once and never change it later.
4. Put the team id into `DEVELOPMENT_TEAM` in `project.yml` so regenerating keeps it.

## 3. The free-account check (for widgets later)
In Signing & Capabilities press **+ Capability** › **App Groups**, then + a group `group.<your bundle id>`.
- If Xcode accepts it with no red error: widgets and the Control Center button can be built on the free account.
- If it shows an error: note the message. Widgets wait; nothing else is affected.
Then remove the capability again (the minus button) so the project matches `project.yml`.

## 4. On the iPhone
1. Connect the iPhone by cable, unlock it, tap **Trust**.
2. iPhone › Settings › Privacy & Security › **Developer Mode** › on (it restarts).
3. In Xcode choose the iPhone as the destination, press ▶.
4. First time: iPhone › Settings › General › VPN & Device Management › your Apple ID › **Trust**.
5. The app stops opening after 7 days. Press ▶ again with the phone connected. **Never delete the app** to fix
   anything: deleting it deletes its novels.

## Tell Claude
- Did the simulator build work? (paste any red errors)
- Did step 3 (App Groups) work on the free account?
- Did it open on the iPhone?
