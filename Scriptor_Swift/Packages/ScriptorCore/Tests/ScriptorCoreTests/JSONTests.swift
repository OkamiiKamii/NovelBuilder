import Testing
@testable import ScriptorCore

@Test(arguments: [
    (0.0, "0"), (-0.0, "0"), (5, "5"), (-5, "-5"), (1.5, "1.5"), (0.1, "0.1"), (100, "100"), (0.001, "0.001"),
    (1e21, "1e+21"), (1e20, "100000000000000000000"), (1e-7, "1e-7"), (1.5e-7, "1.5e-7"), (0.000001, "0.000001"),
    (123456789.125, "123456789.125"), (1_700_000_000_000, "1700000000000"), (2.5e300, "2.5e+300"),
    (0.30000000000000004, "0.30000000000000004"),
])
func numbersAreWrittenAsJavaScriptWritesThem(_ n: Double, _ expected: String) {
    #expect(jsNumber(n) == expected)
}

@Test func keysKeepJavaScriptOrder() throws {
    let v = try JSON.parse(#"{"b":1,"10":2,"a":3,"2":4,"02":5}"#)
    #expect(v.stringify() == #"{"2":4,"10":2,"b":1,"a":3,"02":5}"#)
}

@Test func stringsAreEscapedAsJavaScriptDoes() throws {
    let v: JSON = .string("q\"b\\n\n\t\u{01}é🙂/")
    #expect(v.stringify() == #""q\"b\\n\n\t\u0001é🙂/""#)
    #expect(try JSON.parse(v.stringify()) == v)
    #expect(try JSON.parse(#""🙂""#) == "🙂")
}

@Test func equalityIgnoresKeyOrderButNotNormalisation() throws {
    #expect(try JSON.parse(#"{"a":1,"b":[1,2]}"#) == JSON.parse(#"{"b":[1,2],"a":1}"#))
    #expect(JSON.string("caf\u{E9}") != JSON.string("cafe\u{301}"))
}

@Test func settingAKeyKeepsItsPlaceAndNilRemovesIt() {
    var o: JSONObject = ["a": 1, "b": 2, "c": 3]
    o["b"] = 9
    o["a"] = nil
    o["d"] = 4
    #expect(JSON.object(o).stringify() == #"{"b":9,"c":3,"d":4}"#)
}

@Test func indentedOutputMatchesStringifyWithSpaces() {
    let v: JSON = ["a": [1, 2], "b": [:], "c": []]
    #expect(v.stringify(indent: 2) == "{\n  \"a\": [\n    1,\n    2\n  ],\n  \"b\": {},\n  \"c\": []\n}")
}

@Test(arguments: ["", "{", "[1,]", "{\"a\" 1}", "01", "1.", "\"\u{01}\"", "tru", "1 2", "{'a':1}"])
func badJSONIsRefused(_ text: String) {
    #expect(throws: JSONParseError.self) { try JSON.parse(text) }
}

@Test func trimMatchesJavaScript() {
    #expect(jsTrim("\u{FEFF}\u{A0} a b \n\u{3000}") == "a b")
    #expect(jsTrim("   ") == "")
}

@Test func codeUnitOrderMatchesJavaScript() {
    // U+FF5E (one UTF-16 unit) sorts after U+1F600 (a surrogate pair starting 0xD83D) in JavaScript.
    #expect(jsLess("\u{1F600}", "\u{FF5E}"))
    #expect(!jsLess("b", "a"))
}

/// Known gap (JSON.swift): a lone surrogate from Android reads as U+FFFD; a whole pair is kept.
@Test func aLoneSurrogateBecomesTheReplacementCharacter() throws {
    #expect(try JSON.parse(#""a\ud83db""#) == "a\u{FFFD}b")
    #expect(try JSON.parse(#""\ude42""#) == "\u{FFFD}")
}
