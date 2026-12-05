import SwiftUI

@main
struct ScriptorApp: App {
    var body: some Scene {
        WindowGroup {
            RootView()
                .preferredColorScheme(.dark)
                .tint(Palette.gold)
        }
    }
}
