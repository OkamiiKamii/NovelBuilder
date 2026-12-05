import SwiftUI

/// System Monolith (../scriptor_app/DESIGN.md). Views take colours and fonts from here only.
enum Palette {
    static let background = Color(hex: 0x0A0B0E)
    static let surface = Color(hex: 0x13161F)
    static let elevated = Color(hex: 0x1C202D)
    static let border = Color(hex: 0x272E40)
    static let edge = Color(hex: 0x22395F)
    static let gold = Color(hex: 0xF3B63A)
    static let goldLight = Color(hex: 0xFFD36B)
    static let goldDeep = Color(hex: 0xC98A12)
    static let sky = Color(hex: 0x38BDF8)
    static let text = Color(hex: 0xF8FAFC)
    static let muted = Color(hex: 0x94A3B8)
    static let danger = Color(hex: 0xF87171)
    static let success = Color(hex: 0x4ADE80)

    static let goldGradient = LinearGradient(colors: [goldLight, goldDeep], startPoint: .top, endPoint: .bottom)
    /// The blue glow in the top corner of most screens.
    static let screenGlow = RadialGradient(
        colors: [Color(hex: 0x0F2A4A), Color(hex: 0x0B1426), background],
        center: .topTrailing, startRadius: 0, endRadius: 700)
}

/// Fonts scale with Dynamic Type through `relativeTo`.
enum Typeface {
    static func ui(_ size: CGFloat, relativeTo style: Font.TextStyle = .body) -> Font {
        .custom("Outfit", size: size, relativeTo: style)
    }
    static func book(_ size: CGFloat) -> Font { .custom("Merriweather", size: size, relativeTo: .body) }
    static func title(_ size: CGFloat) -> Font { .custom("Cinzel", size: size, relativeTo: .largeTitle).weight(.bold) }
    static func number(_ size: CGFloat) -> Font { .custom("JetBrains Mono", size: size, relativeTo: .body) }
}

enum Spacing {
    static let screen: CGFloat = 20
    static let gap: CGFloat = 14
    static let radius: CGFloat = 16
    static let touch: CGFloat = 44
}

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255)
    }
}
