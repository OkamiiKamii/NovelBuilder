import Foundation
import Testing
@testable import ScriptorCore

/// Compares Swift answers with the Android TypeScript answers in tool/parity/golden (made by golden.mjs).
private struct Golden<I: Decodable, O: Decodable>: Decodable { let input: I; let output: O }

private func golden<I: Decodable, O: Decodable>(_ name: String) throws -> [Golden<I, O>] {
    let root = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent()
    let url = root.appendingPathComponent("tool/parity/golden/\(name).json")
    return try JSONDecoder().decode([Golden<I, O>].self, from: Data(contentsOf: url))
}

@Test func countWordsMatchesAndroid() throws {
    let cases: [Golden<String, Int>] = try golden("countWords")
    #expect(!cases.isEmpty)
    for c in cases {
        #expect(countWords(c.input) == c.output, "\(c.input.debugDescription)")
    }
}
