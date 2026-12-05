// JSON values as records hold them. A port of ../scriptor_app/src/domain/json.ts, plus a parser and writer that behave
// exactly like JavaScript's JSON.parse and JSON.stringify, so a file read and written here is byte-for-byte what the
// Android app writes:
// - objects keep their key order, with JavaScript's rule that keys like "0", "12" come first, in number order;
// - numbers are written as JavaScript writes them (5, not 5.0; 1e+21; 1e-7);
// - strings are compared by their Unicode scalars, as JavaScript does, not by Swift's canonical equivalence.
// Known gap: JavaScript strings can hold a lone UTF-16 surrogate (half an emoji, `\udXXX`); Swift strings cannot, so
// one reads as U+FFFD. Rows are rewritten only when edited, so this touches at most an edited record (JSONTests).

public enum JSON: Sendable {
    case null
    case bool(Bool)
    case number(Double)
    case string(String)
    case array([JSON])
    case object(JSONObject)
}

// MARK: - Objects

/// A JSON object that keeps key order as JavaScript does.
public struct JSONObject: Sendable, Sequence {
    private var order: [String] = []
    private var values: [String: JSON] = [:]

    public init() {}

    public init(_ pairs: [(String, JSON)]) {
        for (k, v) in pairs { self[k] = v }
    }

    public var count: Int { order.count }
    public var isEmpty: Bool { order.isEmpty }

    /// Keys in JavaScript's order: array-index keys first (ascending), then the rest in insertion order.
    public var keys: [String] {
        let idx = order.filter(isArrayIndex)
        if idx.isEmpty { return order }
        return idx.sorted { UInt32($0)! < UInt32($1)! } + order.filter { !isArrayIndex($0) }
    }

    /// Setting nil removes the key (JavaScript `delete`). Setting an existing key keeps its place.
    public subscript(key: String) -> JSON? {
        get { values[key] }
        set {
            if let newValue {
                if values.updateValue(newValue, forKey: key) == nil { order.append(key) }
            } else if values.removeValue(forKey: key) != nil {
                order.removeAll { $0 == key }
            }
        }
    }

    public func contains(_ key: String) -> Bool { values[key] != nil }

    /// `{ ...self, ...other }`
    public func merging(_ other: JSONObject) -> JSONObject {
        var out = self
        for (k, v) in other { out[k] = v }
        return out
    }

    /// The object without `key`.
    public func removing(_ key: String) -> JSONObject {
        var out = self
        out[key] = nil
        return out
    }

    public func makeIterator() -> AnyIterator<(key: String, value: JSON)> {
        var it = keys.makeIterator()
        return AnyIterator { it.next().map { ($0, values[$0]!) } }
    }

    /// Readers that never throw (json.ts `str`, `mapOrNull`…).
    public func str(_ key: String, _ fallback: String = "") -> String { self[key]?.stringValue ?? fallback }
    public func strOrNull(_ key: String) -> String? { self[key]?.stringValue }
    public func num(_ key: String) -> Double? { self[key]?.numberValue }
    public func map(_ key: String) -> JSONObject? { self[key]?.objectValue }
    public func list(_ key: String) -> [JSON] { self[key]?.arrayValue ?? [] }
    /// A non-empty id (json.ts `idOrNull`).
    public func id(_ key: String = "id") -> String? {
        guard let s = strOrNull(key), !jsTrim(s).isEmpty else { return nil }
        return s
    }
}

/// A canonical array index as JavaScript defines it ("0", "7", "42"; not "07", not 4294967295 or more).
private func isArrayIndex(_ s: String) -> Bool {
    guard let first = s.utf8.first, s.utf8.allSatisfy({ $0 >= 48 && $0 <= 57 }) else { return false }
    if first == 48 { return s.utf8.count == 1 }
    guard s.utf8.count <= 10, let n = UInt64(s) else { return false }
    return n < 4_294_967_295
}

// MARK: - Readers

extension JSON {
    public var stringValue: String? { if case .string(let s) = self { s } else { nil } }
    public var numberValue: Double? { if case .number(let n) = self, n.isFinite { n } else { nil } }
    public var boolValue: Bool? { if case .bool(let b) = self { b } else { nil } }
    public var objectValue: JSONObject? { if case .object(let o) = self { o } else { nil } }
    public var arrayValue: [JSON]? { if case .array(let a) = self { a } else { nil } }
    public var isNull: Bool { if case .null = self { true } else { false } }
}

// MARK: - Equality (json.ts jsonEquals: key order does not matter)

extension JSON: Equatable {
    public static func == (a: JSON, b: JSON) -> Bool {
        switch (a, b) {
        case (.null, .null): true
        case let (.bool(x), .bool(y)): x == y
        case let (.number(x), .number(y)): x == y
        case let (.string(x), .string(y)): x.unicodeScalars.elementsEqual(y.unicodeScalars)
        case let (.array(x), .array(y)): x == y
        case let (.object(x), .object(y)): x == y
        default: false
        }
    }
}

extension JSONObject: Equatable {
    public static func == (a: JSONObject, b: JSONObject) -> Bool {
        guard a.count == b.count else { return false }
        for (k, v) in a { guard let w = b[k], v == w else { return false } }
        return true
    }
}

// MARK: - Literals

extension JSON: ExpressibleByNilLiteral, ExpressibleByBooleanLiteral, ExpressibleByIntegerLiteral,
    ExpressibleByFloatLiteral, ExpressibleByStringLiteral, ExpressibleByArrayLiteral, ExpressibleByDictionaryLiteral
{
    public init(nilLiteral: ()) { self = .null }
    public init(booleanLiteral value: Bool) { self = .bool(value) }
    public init(integerLiteral value: Int) { self = .number(Double(value)) }
    public init(floatLiteral value: Double) { self = .number(value) }
    public init(stringLiteral value: String) { self = .string(value) }
    public init(arrayLiteral elements: JSON...) { self = .array(elements) }
    public init(dictionaryLiteral elements: (String, JSON)...) { self = .object(JSONObject(elements)) }
}

extension JSONObject: ExpressibleByDictionaryLiteral {
    public init(dictionaryLiteral elements: (String, JSON)...) { self.init(elements) }
}

extension JSON {
    public init(_ n: Int64) { self = .number(Double(n)) }
    public init(_ s: String?) { self = s.map(JSON.string) ?? .null }
}

// MARK: - Parsing (JSON.parse)

public struct JSONParseError: Error, CustomStringConvertible {
    public let offset: Int
    public let reason: String
    public var description: String { "Not valid JSON at byte \(offset): \(reason)" }
}

extension JSON {
    public static func parse(_ text: String) throws -> JSON {
        try parse(Array(text.utf8))
    }

    public static func parse(_ bytes: [UInt8]) throws -> JSON {
        var p = Parser(b: bytes)
        if bytes.starts(with: [0xEF, 0xBB, 0xBF]) { p.i = 3 }  // A byte-order mark, as some editors write.
        p.skipSpace()
        let v = try p.value(depth: 0)
        p.skipSpace()
        guard p.i == bytes.count else { throw p.fail("text after the end") }
        return v
    }
}

private struct Parser {
    let b: [UInt8]
    var i = 0

    func fail(_ reason: String) -> JSONParseError { JSONParseError(offset: i, reason: reason) }

    mutating func skipSpace() {
        while i < b.count, b[i] == 0x20 || b[i] == 0x0A || b[i] == 0x0D || b[i] == 0x09 { i += 1 }
    }

    mutating func literal(_ word: String, _ v: JSON) throws -> JSON {
        let w = Array(word.utf8)
        guard b.count - i >= w.count, Array(b[i..<i + w.count]) == w else { throw fail("unexpected character") }
        i += w.count
        return v
    }

    mutating func value(depth: Int) throws -> JSON {
        guard depth < 512 else { throw fail("nested too deeply") }
        guard i < b.count else { throw fail("unexpected end") }
        switch b[i] {
        case 0x7B: return try object(depth: depth)
        case 0x5B: return try array(depth: depth)
        case 0x22: return .string(try string())
        case 0x74: return try literal("true", .bool(true))
        case 0x66: return try literal("false", .bool(false))
        case 0x6E: return try literal("null", .null)
        default: return .number(try number())
        }
    }

    mutating func object(depth: Int) throws -> JSON {
        i += 1
        var o = JSONObject()
        skipSpace()
        if i < b.count, b[i] == 0x7D { i += 1; return .object(o) }
        while true {
            skipSpace()
            guard i < b.count, b[i] == 0x22 else { throw fail("expected a key") }
            let k = try string()
            skipSpace()
            guard i < b.count, b[i] == 0x3A else { throw fail("expected ':'") }
            i += 1
            skipSpace()
            o[k] = try value(depth: depth + 1)
            skipSpace()
            guard i < b.count else { throw fail("unexpected end") }
            if b[i] == 0x2C { i += 1; continue }
            if b[i] == 0x7D { i += 1; return .object(o) }
            throw fail("expected ',' or '}'")
        }
    }

    mutating func array(depth: Int) throws -> JSON {
        i += 1
        var a: [JSON] = []
        skipSpace()
        if i < b.count, b[i] == 0x5D { i += 1; return .array(a) }
        while true {
            skipSpace()
            a.append(try value(depth: depth + 1))
            skipSpace()
            guard i < b.count else { throw fail("unexpected end") }
            if b[i] == 0x2C { i += 1; continue }
            if b[i] == 0x5D { i += 1; return .array(a) }
            throw fail("expected ',' or ']'")
        }
    }

    mutating func hex4() throws -> UInt32 {
        guard b.count - i >= 4 else { throw fail("short \\u escape") }
        var v: UInt32 = 0
        for _ in 0..<4 {
            let c = b[i]
            let d: UInt32
            switch c {
            case 0x30...0x39: d = UInt32(c - 0x30)
            case 0x41...0x46: d = UInt32(c - 0x41 + 10)
            case 0x61...0x66: d = UInt32(c - 0x61 + 10)
            default: throw fail("bad \\u escape")
            }
            v = v << 4 | d
            i += 1
        }
        return v
    }

    mutating func string() throws -> String {
        i += 1
        var out = String.UnicodeScalarView()
        var runStart = i
        func flush(_ p: inout Parser, _ out: inout String.UnicodeScalarView, upTo end: Int) {
            if end > runStart { out.append(contentsOf: String(decoding: p.b[runStart..<end], as: UTF8.self).unicodeScalars) }
        }
        while true {
            guard i < b.count else { throw fail("unterminated string") }
            let c = b[i]
            if c == 0x22 {
                flush(&self, &out, upTo: i)
                i += 1
                return String(out)
            }
            if c < 0x20 { throw fail("control character in a string") }
            if c != 0x5C { i += 1; continue }
            flush(&self, &out, upTo: i)
            i += 1
            guard i < b.count else { throw fail("unterminated string") }
            let e = b[i]
            i += 1
            switch e {
            case 0x22: out.append("\"")
            case 0x5C: out.append("\\")
            case 0x2F: out.append("/")
            case 0x62: out.append("\u{08}")
            case 0x66: out.append("\u{0C}")
            case 0x6E: out.append("\n")
            case 0x72: out.append("\r")
            case 0x74: out.append("\t")
            case 0x75:
                let u = try hex4()
                if (0xD800...0xDBFF).contains(u), b.count - i >= 6, b[i] == 0x5C, b[i + 1] == 0x75 {
                    let save = i
                    i += 2
                    let lo = try hex4()
                    if (0xDC00...0xDFFF).contains(lo) {
                        out.append(Unicode.Scalar(0x10000 + ((u - 0xD800) << 10) + (lo - 0xDC00))!)
                    } else {
                        out.append("\u{FFFD}")  // A lone surrogate cannot live in a Swift string.
                        i = save
                    }
                } else {
                    out.append(Unicode.Scalar(u) ?? "\u{FFFD}")
                }
            default: throw fail("bad escape")
            }
            runStart = i
        }
    }

    mutating func number() throws -> Double {
        let start = i
        if i < b.count, b[i] == 0x2D { i += 1 }
        guard i < b.count, (0x30...0x39).contains(b[i]) else { throw fail("unexpected character") }
        if b[i] == 0x30 { i += 1 } else { while i < b.count, (0x30...0x39).contains(b[i]) { i += 1 } }
        if i < b.count, b[i] == 0x2E {
            i += 1
            guard i < b.count, (0x30...0x39).contains(b[i]) else { throw fail("bad number") }
            while i < b.count, (0x30...0x39).contains(b[i]) { i += 1 }
        }
        if i < b.count, b[i] == 0x65 || b[i] == 0x45 {
            i += 1
            if i < b.count, b[i] == 0x2B || b[i] == 0x2D { i += 1 }
            guard i < b.count, (0x30...0x39).contains(b[i]) else { throw fail("bad number") }
            while i < b.count, (0x30...0x39).contains(b[i]) { i += 1 }
        }
        guard let d = Double(String(decoding: b[start..<i], as: UTF8.self)) else { throw fail("bad number") }
        return d
    }
}

// MARK: - Writing (JSON.stringify)

extension JSON {
    /// Exactly what JavaScript's `JSON.stringify(value)` (no spacing) produces.
    public func stringify() -> String {
        var out = ""
        write(to: &out, indent: nil, level: 0)
        return out
    }

    /// `JSON.stringify(value, null, spaces)`.
    public func stringify(indent spaces: Int) -> String {
        var out = ""
        write(to: &out, indent: String(repeating: " ", count: spaces), level: 0)
        return out
    }

    private func write(to out: inout String, indent: String?, level: Int) {
        switch self {
        case .null: out += "null"
        case .bool(let v): out += v ? "true" : "false"
        case .number(let n): out += jsNumber(n)
        case .string(let s): writeString(s, to: &out)
        case .array(let a):
            if a.isEmpty { out += "[]"; return }
            out += "["
            for (n, v) in a.enumerated() {
                if n > 0 { out += "," }
                newline(&out, indent, level + 1)
                v.write(to: &out, indent: indent, level: level + 1)
            }
            newline(&out, indent, level)
            out += "]"
        case .object(let o):
            if o.isEmpty { out += "{}"; return }
            out += "{"
            var first = true
            for (k, v) in o {
                if !first { out += "," }
                first = false
                newline(&out, indent, level + 1)
                writeString(k, to: &out)
                out += indent == nil ? ":" : ": "
                v.write(to: &out, indent: indent, level: level + 1)
            }
            newline(&out, indent, level)
            out += "}"
        }
    }
}

private func newline(_ out: inout String, _ indent: String?, _ level: Int) {
    guard let indent else { return }
    out += "\n"
    for _ in 0..<level { out += indent }
}

private func writeString(_ s: String, to out: inout String) {
    out += "\""
    for u in s.unicodeScalars {
        switch u {
        case "\"": out += "\\\""
        case "\\": out += "\\\\"
        case "\u{08}": out += "\\b"
        case "\u{0C}": out += "\\f"
        case "\n": out += "\\n"
        case "\r": out += "\\r"
        case "\t": out += "\\t"
        default:
            if u.value < 0x20 {
                let h = String(u.value, radix: 16)
                out += "\\u" + String(repeating: "0", count: 4 - h.count) + h
            } else {
                out.unicodeScalars.append(u)
            }
        }
    }
    out += "\""
}

/// JavaScript's Number.prototype.toString for a finite double (ECMAScript Number::toString), built from Swift's
/// shortest round-trip digits.
func jsNumber(_ d: Double) -> String {
    guard d.isFinite else { return "null" }
    if d == 0 { return "0" }
    let negative = d < 0
    // Swift's description gives the shortest digits that read back as the same double, as JavaScript does.
    var text = (negative ? -d : d).description
    var exp = 0
    if let e = text.firstIndex(where: { $0 == "e" || $0 == "E" }) {
        exp = Int(text[text.index(after: e)...])!
        text = String(text[..<e])
    }
    var digits = text.replacingOccurrences(of: ".", with: "")
    var point = text.firstIndex(of: ".").map { text.distance(from: text.startIndex, to: $0) } ?? text.count
    while digits.hasPrefix("0") { digits.removeFirst(); point -= 1 }
    while digits.hasSuffix("0") { digits.removeLast() }
    let k = digits.count
    let n = point + exp  // value = 0.digits × 10^n
    let chars = Array(digits)
    var s: String
    if k <= n && n <= 21 {
        s = digits + String(repeating: "0", count: n - k)
    } else if 0 < n && n <= 21 {
        s = String(chars[0..<n]) + "." + String(chars[n...])
    } else if -6 < n && n <= 0 {
        s = "0." + String(repeating: "0", count: -n) + digits
    } else {
        let e = n - 1
        s = String(chars[0]) + (k > 1 ? "." + String(chars[1...]) : "") + "e" + (e < 0 ? "-" : "+") + String(abs(e))
    }
    return negative ? "-" + s : s
}

/// JavaScript's String.prototype.trim (its whitespace and line terminators).
public func jsTrim(_ s: String) -> String {
    func space(_ u: Unicode.Scalar) -> Bool {
        switch u.value {
        case 0x09...0x0D, 0x20, 0xA0, 0x1680, 0x2000...0x200A, 0x2028, 0x2029, 0x202F, 0x205F, 0x3000, 0xFEFF: true
        default: false
        }
    }
    let v = s.unicodeScalars
    guard let a = v.firstIndex(where: { !space($0) }) else { return "" }
    let b = v.lastIndex(where: { !space($0) })!
    return String(v[a...b])
}

/// JavaScript's default string order (by UTF-16 code units), as `a < b` compares in TypeScript.
public func jsLess(_ a: String, _ b: String) -> Bool {
    a.utf16.lexicographicallyPrecedes(b.utf16)
}
