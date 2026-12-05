import Foundation
import Testing
@testable import ScriptorCore

/// Compares Swift answers with the Android TypeScript answers in tool/parity/golden (made by golden.mjs).

let repoRoot = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    .deletingLastPathComponent().deletingLastPathComponent()

func parityFile(_ path: String) throws -> String {
    try String(contentsOf: repoRoot.appendingPathComponent("tool/parity/\(path)"), encoding: .utf8)
}

/// The same ids golden.mjs makes: id-000001, id-000002, …
func counterIds() -> () -> String {
    var n = 0
    return {
        n += 1
        let s = String(n)
        return "id-" + String(repeating: "0", count: max(0, 6 - s.count)) + s
    }
}

let parityNovels: [String] = {
    let dir = repoRoot.appendingPathComponent("tool/parity/cases/novels")
    return ((try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? [])
        .filter { $0.hasSuffix(".novel.json") }.sorted()
}()

private struct Golden<I: Decodable, O: Decodable>: Decodable { let input: I; let output: O }

@Test func countWordsMatchesAndroid() throws {
    let cases = try JSONDecoder().decode([Golden<String, Int>].self, from: Data(try parityFile("golden/countWords.json").utf8))
    #expect(!cases.isEmpty)
    for c in cases { #expect(countWords(c.input) == c.output, "\(c.input.debugDescription)") }
}

@Test func thereAreNovelsToCompare() { #expect(parityNovels.count >= 14) }

/// Read and written back, every novel is byte for byte what the Android app writes.
@Test(arguments: parityNovels)
func roundTripMatchesAndroid(_ file: String) throws {
    let input = try JSON.parse(try parityFile("cases/novels/\(file)"))
    let s = try NovelSnapshot.fromJSON(input, createId: counterIds())
    let expected = try parityFile("golden/roundtrip/\(file)")
    let actual = s.toJSON().stringify()
    #expect(actual == expected, "first difference at \(firstDifference(actual, expected))")
}

/// A copy (new ids for everything, references rewritten) is byte for byte the Android app's copy.
@Test(arguments: parityNovels)
func copyMatchesAndroid(_ file: String) throws {
    let ids = counterIds()
    let input = try JSON.parse(try parityFile("cases/novels/\(file)"))
    let copy = copyNovel(try NovelSnapshot.fromJSON(input, createId: ids), title: "Copy", now: 1_700_000_000_000, createId: ids)
    let expected = try parityFile("golden/copy/\(file)")
    let actual = copy.toJSON().stringify()
    #expect(actual == expected, "first difference at \(firstDifference(actual, expected))")
}

func firstDifference(_ a: String, _ b: String) -> String {
    let x = Array(a.utf8), y = Array(b.utf8)
    let i = (0..<min(x.count, y.count)).first { x[$0] != y[$0] } ?? min(x.count, y.count)
    let around = { (z: [UInt8]) in String(decoding: z[max(0, i - 60)..<min(z.count, i + 60)], as: UTF8.self) }
    return "byte \(i)\n  swift:   \(around(x))\n  android: \(around(y))"
}
