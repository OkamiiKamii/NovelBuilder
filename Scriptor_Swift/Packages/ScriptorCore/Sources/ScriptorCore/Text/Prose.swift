// Port of ../scriptor_app/src/domain/prose.ts (countWords).

private enum Kind { case letter, digit, connector, other }

private let midLetter: Set<UInt32> = [0x3a, 0xb7, 0x387, 0x5f4, 0x2027, 0xfe13, 0xfe55, 0xff1a]
private let midNumLet: Set<UInt32> = [0x2e, 0x27, 0x2019, 0x2018, 0xfe52, 0xff07, 0xff0e]
private let midNum: Set<UInt32> = [
    0x2c, 0x3b, 0x37e, 0x589, 0x60c, 0x60d, 0x66c, 0x7f8, 0x2044, 0xfe10, 0xfe14, 0xfe50, 0xfe54, 0xff0c, 0xff1b,
]

/// nil for a combining mark (it belongs to the character before it).
private func kindOf(_ s: Unicode.Scalar) -> Kind? {
    switch s.properties.generalCategory {
    case .nonspacingMark, .spacingMark, .enclosingMark: return nil
    case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter: return .letter
    case .decimalNumber: return .digit
    case .connectorPunctuation: return .connector
    default: return .other
    }
}

private func wordish(_ k: Kind?) -> Bool { k == .letter || k == .digit || k == .connector }

/// How many words a text has, counted as the Android app counts them: "don't", "e.g.", "3.14", "1,000" and
/// "_snake_case" are one word each; "well-known" is two.
public func countWords(_ text: String) -> Int {
    let chars = Array(text.unicodeScalars)
    let kinds = chars.map(kindOf)
    var words = 0
    var i = 0
    while i < chars.count {
        guard wordish(kinds[i]) else { i += 1; continue }
        words += 1
        var last = kinds[i]!
        i += 1
        while i < chars.count {
            guard let k = kinds[i] else { i += 1; continue }
            if wordish(k) { last = k; i += 1; continue }
            let next: Kind? = i + 1 < chars.count ? kinds[i + 1] : nil
            let r = chars[i].value
            let joinsLetters = last == .letter && next == .letter && (midLetter.contains(r) || midNumLet.contains(r))
            let joinsDigits = last == .digit && next == .digit && (midNum.contains(r) || midNumLet.contains(r))
            if joinsLetters || joinsDigits { i += 2; last = next!; continue }
            break
        }
    }
    return words
}
