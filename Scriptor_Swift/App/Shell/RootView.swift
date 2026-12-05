import SwiftUI
import ScriptorCore

/// The five areas, as in the Android app. Each tab gets its real screen in later phases.
enum Area: String, CaseIterable, Identifiable {
    case library, write, organize, analytics, settings
    var id: Self { self }

    var label: String {
        switch self {
        case .library: "Library"
        case .write: "Write"
        case .organize: "Organize"
        case .analytics: "Analytics"
        case .settings: "Settings"
        }
    }

    var symbol: String {
        switch self {
        case .library: "books.vertical"
        case .write: "pencil.line"
        case .organize: "square.grid.3x1.below.line.grid.1x2"
        case .analytics: "chart.bar"
        case .settings: "gearshape"
        }
    }

    /// The PLAN.md phase that builds this screen.
    var phase: Int {
        switch self {
        case .library, .settings: 2
        case .write: 3
        case .organize: 4
        case .analytics: 8
        }
    }
}

struct RootView: View {
    @State private var area: Area = .library

    var body: some View {
        TabView(selection: $area) {
            ForEach(Area.allCases) { area in
                Tab(area.label, systemImage: area.symbol, value: area) {
                    PlaceholderScreen(area: area)
                }
            }
        }
    }
}

private struct PlaceholderScreen: View {
    let area: Area

    var body: some View {
        ZStack(alignment: .topLeading) {
            Palette.screenGlow.ignoresSafeArea()
            VStack(alignment: .leading, spacing: Spacing.gap) {
                Text(area.label)
                    .font(Typeface.title(32))
                    .foregroundStyle(Palette.text)
                VStack(alignment: .leading, spacing: 8) {
                    Text("COMING IN PHASE \(area.phase)")
                        .font(Typeface.ui(12, relativeTo: .caption).weight(.semibold))
                        .tracking(2)
                        .foregroundStyle(Palette.gold)
                    Text("“The light answered.” has \(countWords("The light answered.")) words.")
                        .font(Typeface.book(15))
                        .foregroundStyle(Palette.muted)
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Palette.surface.opacity(0.88), in: .rect(cornerRadius: Spacing.radius))
                .overlay(RoundedRectangle(cornerRadius: Spacing.radius).stroke(Palette.edge))
            }
            .padding(.horizontal, Spacing.screen)
            .padding(.top, 8)
        }
    }
}

#Preview("iPhone 16 Pro Max") {
    RootView().preferredColorScheme(.dark).tint(Palette.gold)
}
