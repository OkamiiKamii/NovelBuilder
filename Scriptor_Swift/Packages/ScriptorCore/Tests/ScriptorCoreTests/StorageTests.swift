import Foundation
import Testing
@testable import ScriptorCore

/// A store on an in-memory library with a clock the test moves.
final class Fixture {
    let db: AppDatabase
    var now: Double = 1000
    lazy var store = NovelStore(db: db, clock: { [unowned self] in self.now })
    lazy var drafts = DraftStore(db: db, clock: { [unowned self] in self.now })
    lazy var points = RestorePointStore(db: db, clock: { [unowned self] in self.now }, keepPerNovel: 3)
    lazy var settings = SettingsStore(db: db)

    init() throws { db = try AppDatabase.open(MemoryLibraryFile()) }
}

func novel(_ id: String = "n1", chapters: [JSONObject] = []) -> NovelSnapshot {
    NovelSnapshot(project: ["id": .string(id), "title": "Book"], collections: [("chapters", chapters)])
}

func chapter(_ id: String, words: Int = 0, kind: String = "chapter", status: String = "drafting") -> JSONObject {
    ["id": .string(id), "kind": .string(kind), "wordCount": .number(Double(words)), "status": .string(status)]
}

@Suite struct DatabaseTests {
    @Test func newLibraryHasTheLatestSchema() throws {
        let f = try Fixture()
        #expect(f.db.schemaVersion == latestSchemaVersion)
        let tables = try f.db.raw.all("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").compactMap { $0["name"]?.text }
        #expect(tables == ["drafts", "meta", "novels", "records", "restore_points", "settings"])
    }

    @Test func aLibraryFromANewerAppIsRefusedUntouched() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("scriptor-\(UUID().uuidString)")
        let path = dir.appendingPathComponent("library.db").path
        let file = DiskLibraryFile(path: path)
        let db = try AppDatabase.open(file)
        try db.raw.exec("PRAGMA user_version = 99")
        db.close()
        #expect(throws: DatabaseOpenError.self) { try AppDatabase.open(file) }
        let again = try SQLConnection(path: path)
        #expect(try again.first("PRAGMA user_version")?["user_version"] == .int(99))
        again.close()
    }

    @Test func anOlderLibraryIsCopiedBeforeItIsUpgraded() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("scriptor-\(UUID().uuidString)")
        let path = dir.appendingPathComponent("library.db").path
        let file = DiskLibraryFile(path: path)
        let v1 = try AppDatabase.open(file, steps: [migrations[0]])
        try NovelStore(db: v1).putNovel(novel())
        v1.close()
        let db = try AppDatabase.open(file)
        #expect(db.schemaVersion == 2)
        #expect(FileManager.default.fileExists(atPath: path + ".before-v2"))
        #expect(try NovelStore(db: db).load("n1") != nil)
        let journal = try db.raw.first("PRAGMA journal_mode")?["journal_mode"]?.text
        #expect(journal == "wal")
        db.close()
    }

    @Test func aFailedTransactionSavesNothing() throws {
        let f = try Fixture()
        try f.store.putNovel(novel())
        #expect(throws: SQLError.self) {
            try f.db.transaction {
                try f.db.raw.run("UPDATE novels SET updated_at = 5")
                throw SQLError(message: "boom")
            }
        }
        #expect(try f.db.raw.first("SELECT updated_at FROM novels")?["updated_at"] == .int(1000))
    }
}

@Suite struct NovelStoreTests {
    @Test func aNovelComesBackAsItWasStored() throws {
        let f = try Fixture()
        let s = novel(chapters: [chapter("b"), chapter("a"), ["id": "c", "unknown": ["deep": true]]])
            .withRows("fromTheFuture", [["id": "z"]])
        try f.store.putNovel(s)
        let back = try #require(try f.store.load("n1"))
        #expect(back.rows("chapters").map { $0.str("id") } == ["b", "a", "c"])
        #expect(back.rows("chapters")[2]["unknown"] == ["deep": true])
        #expect(back.rows("fromTheFuture").count == 1)
        #expect(try f.store.listNovels().map(\.title) == ["Book"])
    }

    @Test func savingChangesWritesOnlyTheDifference() throws {
        let f = try Fixture()
        try f.store.putNovel(novel(chapters: [chapter("a"), chapter("b")]))
        let before = try #require(try f.store.load("n1"))
        let v = f.store.versionOf("n1", ["chapters"])
        f.now = 2000
        let after = before.withRows("chapters", [chapter("a", words: 10), chapter("c")])
        try f.store.saveChanges(before: before, after: after)
        let back = try #require(try f.store.load("n1"))
        #expect(back.rows("chapters").map { $0.str("id") } == ["a", "c"])
        #expect(back.rows("chapters")[0].num("wordCount") == 10)
        #expect(f.store.versionOf("n1", ["chapters"]) > v)
        #expect(try f.db.raw.first("SELECT updated_at FROM records WHERE id = 'a'")?["updated_at"] == .int(2000))
    }

    @Test func aStaleSaveWritesNothing() throws {
        let f = try Fixture()
        try f.store.putNovel(novel(chapters: [chapter("a")]))
        let read = try #require(try f.store.load("n1"))
        try f.store.saveChanges(before: read, after: read.withRows("chapters", [chapter("a", words: 5)]))
        #expect(throws: StaleWriteError.self) {
            try f.store.saveChanges(before: read, after: read.withRows("chapters", [chapter("a", words: 99), chapter("new")]))
        }
        let back = try #require(try f.store.load("n1"))
        #expect(back.rows("chapters").map { $0.num("wordCount") } == [5])
    }

    @Test func writeRowsChecksWhatWasRead() throws {
        let f = try Fixture()
        try f.store.putNovel(novel(chapters: [chapter("a")]))
        try f.store.writeRows("n1", [.put("chapters", chapter("b"), expect: .some(nil))])
        #expect(throws: StaleWriteError.self) {
            try f.store.writeRows("n1", [.put("chapters", chapter("c")), .put("chapters", chapter("b"), expect: .some(nil))])
        }
        #expect(try f.store.rowsIn("n1", "chapters").map { $0.str("id") } == ["a", "b"])
        try f.store.writeRows("n1", [.delete("chapters", "a", expect: .some(chapter("a")))])
        #expect(try f.store.countIn("n1", "chapters") == 1)
        #expect(try f.store.novel("n1")?.raw.num("updatedAt") == 1000)
    }

    @Test func deletingANovelTakesItsDraftsButKeepsRestorePoints() throws {
        let f = try Fixture()
        let s = novel()
        try f.store.putNovel(s)
        try f.drafts.put("n1", "chapter:a", ["text": "unsaved"])
        try f.points.add(id: "p1", snapshot: s.toJSON(), title: "Book", reason: "Before deleting")
        try f.store.deleteNovel("n1")
        #expect(try f.store.load("n1") == nil)
        #expect(try f.drafts.leftIn("n1").isEmpty)
        #expect(try f.points.list("n1").map(\.id) == ["p1"])
        let back = try NovelSnapshot.fromJSON(try #require(try f.points.snapshotJSON("p1")))
        try f.store.putNovel(back)
        #expect(try f.store.exists("n1"))
    }

    @Test func reviewCopiesAreReadOnlyForNow() throws {
        let f = try Fixture()
        var s = novel(chapters: [chapter("a")])
        s.project["review"] = ["role": "editor", "memberId": "m"]
        try f.store.putNovel(s)
        let read = try #require(try f.store.load("n1"))
        #expect(throws: PermissionError.self) {
            try f.store.saveChanges(before: read, after: read.withRows("chapters", [chapter("a", words: 3)]))
        }
        #expect(throws: PermissionError.self) { try f.store.writeRows("n1", [.put("chapters", chapter("b"))]) }
        var pinned = read.project
        pinned["pinned"] = true
        try f.store.putNovelDetails(pinned)
        var retitled = read.project
        retitled["title"] = "Mine now"
        #expect(throws: PermissionError.self) { try f.store.putNovelDetails(retitled) }
    }

    @Test func libraryNumbersAreCountedWithoutLoading() throws {
        let f = try Fixture()
        try f.store.putNovel(
            novel(chapters: [chapter("a", words: 100, status: "final"), chapter("b", words: 50, kind: "scene")])
                .withRows("writingSessions", [["id": "w", "added": 30, "day": "2026-12-01", "lastActiveAt": 777]])
                .withRows("loreEntries", [["id": "k", "category": "character"], ["id": "p", "category": "place"]]))
        let st = try #require(try f.store.stats()["n1"])
        #expect(st == NovelStats(words: 150, chapters: 1, scenes: 1, characters: 1, entries: 2, lastWrittenAt: 777))
        #expect(try f.store.finishedChapters() == 1)
        #expect(try f.store.writingLog().map(\.added) == [30])
        #expect(try f.store.rowsForNode("n1", "chapters", "none").isEmpty)
    }

    @Test func theSampleNovelIsAddedOnceAndNotCounted() throws {
        let f = try Fixture()
        let file = try sampleNovelFile()
        let id = try #require(try addSampleNovelOnFirstStart(f.store, f.settings, file, now: 1))
        #expect(try addSampleNovelOnFirstStart(f.store, f.settings, file, now: 2) == nil)
        try f.store.deleteNovel(id)
        #expect(try addSampleNovelOnFirstStart(f.store, f.settings, file, now: 3) == nil)
        #expect(try f.store.listNovels().isEmpty)
        try addSampleNovel(f.store, file, now: 4)
        #expect(try f.store.finishedChapters() == 0)
        #expect(try f.store.writingLog().isEmpty)
    }
}

@Suite struct DraftsAndSettingsTests {
    @Test func draftsAreKeptUntilDiscarded() throws {
        let f = try Fixture()
        try f.store.putNovel(novel())
        try f.drafts.put("n1", "chapter:a", ["text": "one"], baseRev: 3)
        f.now = 2000
        try f.drafts.put("n1", "chapter:a", ["text": "two"], baseRev: 4)
        let d = try #require(try f.drafts.get("n1", "chapter:a"))
        #expect(d.value == ["text": "two"] && d.baseRev == 4 && d.updatedAt == 2000)
        try f.db.raw.run("UPDATE drafts SET json = 'not json'")
        #expect(try f.drafts.get("n1", "chapter:a")?.value == "not json")
        try f.drafts.discard("n1", "chapter:a")
        #expect(try f.drafts.leftIn("n1").isEmpty)
    }

    @Test func restorePointsKeepOnlyTheNewest() throws {
        let f = try Fixture()
        for i in 1...5 {
            f.now = Double(i)
            try f.points.add(id: "p\(i)", snapshot: novel().toJSON(), title: "Book", reason: "r")
        }
        #expect(try f.points.list("n1").map(\.id) == ["p5", "p4", "p3"])
        try f.points.remove("p4")
        #expect(try f.points.list().map(\.id) == ["p5", "p3"])
    }

    @Test func settingsReadBackAndDamageReadsAsUnset() throws {
        let f = try Fixture()
        #expect(try f.settings.read(openNovelSettingKey) == nil)
        try f.settings.write(openNovelSettingKey, "n1")
        #expect(try f.settings.read(openNovelSettingKey) == "n1")
        try f.db.raw.run("UPDATE settings SET json = '{bad'")
        #expect(try f.settings.read(openNovelSettingKey) == nil)
    }
}

/// A library file written by the Android app's own storage code (golden.mjs) opens here with nothing lost. A copy is
/// opened, so the golden file is never changed.
@Test func androidLibraryOpens() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent("scriptor-\(UUID().uuidString)")
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    let path = dir.appendingPathComponent("library.sqlite3").path
    try FileManager.default.copyItem(
        atPath: repoRoot.appendingPathComponent("tool/parity/golden/android-library.sqlite3").path, toPath: path)
    let db = try AppDatabase.open(DiskLibraryFile(path: path))
    defer { db.close() }
    #expect(db.schemaVersion == latestSchemaVersion)
    let store = NovelStore(db: db)
    let novels = try store.listNovels()
    #expect(novels.map(\.title) == [sampleNovelTitle])
    let id = try #require(novels.first?.id)
    let loaded = try #require(try store.load(id))
    #expect(loaded.toJSON().stringify() == (try parityFile("golden/android-library.expected.json")))
    let draft = try #require(try DraftStore(db: db).get(id, "chapter:x"))
    #expect(draft.value == ["text": "unsaved é🙂"] && draft.baseRev == 3 && draft.updatedAt == 1_700_000_000_001)
    #expect(try RestorePointStore(db: db).list(id).map(\.reason) == ["Before a test"])
    #expect(try SettingsStore(db: db).read(openNovelSettingKey) == .string(id))
    #expect((try store.stats()[id]?.chapters ?? 0) >= 15)
    // And it saves back: a change made here is read back.
    try store.writeRows(id, [.put("chapters", ["id": "new-one", "kind": "chapter", "status": "idea"])])
    #expect(try store.row(id, "chapters", "new-one") != nil)
}

@Test func aSecondUpgradeCopyGetsANumberAndNoTempIsLeft() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent("scriptor-\(UUID().uuidString)")
    let path = dir.appendingPathComponent("library.db").path
    let file = DiskLibraryFile(path: path)
    try AppDatabase.open(file, steps: [migrations[0]]).close()
    try file.copyBeside(suffix: ".before-v2")
    try file.copyBeside(suffix: ".before-v2")
    #expect(FileManager.default.fileExists(atPath: path + ".before-v2"))
    #expect(FileManager.default.fileExists(atPath: path + ".before-v2.1"))
    #expect(!FileManager.default.fileExists(atPath: path + ".before-v2.tmp"))
}

@Test func textWithANulCharacterIsKeptWhole() throws {
    let f = try Fixture()
    try f.settings.write("k", "x")
    try f.db.raw.run("INSERT INTO meta (key, value) VALUES (?, ?)", [.text("a\u{0}b"), .text("v\u{0}w é")])
    let r = try f.db.raw.first("SELECT key, value FROM meta")
    #expect(r?["key"] == .text("a\u{0}b") && r?["value"] == .text("v\u{0}w é"))
}
