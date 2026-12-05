// The novels stored on this device. Screens never touch the database: they go through this repository.
// A port of ../scriptor_app/src/data/novelStore.ts.
//
// Every method that writes is one transaction. `revision` changes after every successful write and listeners are told.
//
// REVIEW COPIES (FEATURES.md §33): Android judges every write on a review copy by the reviewer's role. Until that is
// ported (phase 7), a review copy here is read-only except for the details a person keeps for themselves (pinned,
// archived…), so nothing can be written that the role might not allow.

/// A change that would overwrite something saved since it was read. Nothing is written when this is thrown.
public struct StaleWriteError: Error, CustomStringConvertible {
    public let what: String
    public var description: String {
        "\(what) changed since it was opened. Nothing was saved, so the newer version is kept."
    }
}

/// A change the person's role on a review copy does not allow. Nothing is written.
public struct PermissionError: Error, CustomStringConvertible {
    public let description: String
}

/// A novel's own details (the file's `project`). Fields Scriptor does not know are kept in `raw`.
public struct NovelDetails: Sendable, Equatable {
    public let raw: JSONObject
    public var id: String { raw.str("id") }
    public var title: String { raw.str("title") }
}

/// What a novel holds, counted from its records.
public struct NovelStats: Sendable, Equatable {
    public var words = 0
    public var chapters = 0
    public var scenes = 0
    public var characters = 0
    public var entries = 0
    public var events = 0
    public var threads = 0
    /// The end of its latest writing session that added or removed words.
    public var lastWrittenAt: Double?
}

/// One record to write (`value` set) or remove (`value` nil), optionally only if it is still as read.
public struct RowWrite: Sendable {
    public let collection: String
    public let id: String
    public let value: JSONObject?
    /// What the stored record must still be (`.some(nil)`: must not exist). Nil for no check.
    public let expect: JSONObject??

    public static func put(_ collection: String, _ value: JSONObject, expect: JSONObject?? = nil) -> RowWrite {
        RowWrite(collection: collection, id: value.str("id"), value: value, expect: expect)
    }

    public static func delete(_ collection: String, _ id: String, expect: JSONObject?? = nil) -> RowWrite {
        RowWrite(collection: collection, id: id, value: nil, expect: expect)
    }
}

/// The roles a review copy is made for; owner and co-author copies are ordinary novels.
private let reviewRoles: Set<String> = ["editor", "reader", "viewer"]

func isReviewCopy(_ project: JSONObject) -> Bool {
    guard let role = project.map("review")?.strOrNull("role") else { return false }
    return reviewRoles.contains(role)
}

private let personal: Set<String> = ["pinned", "archived", "lastOpenedAt", "updatedAt"]
private let readOnlyReview = "This is a review copy. It can be read here; changing it comes in a later version."

public final class NovelStore {
    public let db: AppDatabase
    private let clock: () -> Double
    public private(set) var revision = 0
    private var listeners: [Int: () -> Void] = [:]
    private var nextListener = 0
    private var written: [String: Int] = [:]
    private var wholly: [String: Int] = [:]

    public init(db: AppDatabase, clock: @escaping () -> Double = nowMillis) {
        self.db = db
        self.clock = clock
    }

    private var sql: SQLConnection { db.raw }

    // MARK: Change tracking

    /// Returns a function that stops listening.
    public func subscribe(_ listener: @escaping () -> Void) -> () -> Void {
        let id = nextListener
        nextListener += 1
        listeners[id] = listener
        return { [weak self] in self?.listeners[id] = nil }
    }

    private func changed() {
        revision += 1
        for l in listeners.values { l() }
    }

    /// Tells the screens something they show changed outside any novel (a setting of this device).
    public func touchSettings() { changed() }

    private func wrote(_ projectId: String, _ collections: some Sequence<String>) {
        for c in collections { written[projectId + "\u{0}" + c, default: 0] += 1 }
    }

    /// A number that moves whenever any of `collections` of the novel (or its own row, as "project") is written, or
    /// the novel is stored whole or deleted. Cheap: nothing is read.
    public func versionOf(_ projectId: String, _ collections: some Sequence<String>) -> Int {
        var v = wholly[projectId] ?? 0
        for c in collections { v += written[projectId + "\u{0}" + c] ?? 0 }
        return v
    }

    // MARK: Reading

    private func parse(_ v: SQLValue?) throws -> JSONObject {
        guard let o = try JSON.parse(v?.text ?? "").objectValue else { throw SQLError(message: "A stored record is not an object.") }
        return o
    }

    /// Every novel's details, most recently changed first.
    public func listNovels() throws -> [NovelDetails] {
        try sql.all("SELECT json FROM novels ORDER BY updated_at DESC, id").map { NovelDetails(raw: try parse($0["json"])) }
    }

    public func exists(_ projectId: String) throws -> Bool {
        try sql.first("SELECT 1 AS x FROM novels WHERE id = ?", [.text(projectId)]) != nil
    }

    public func novel(_ projectId: String) throws -> NovelDetails? {
        try sql.first("SELECT json FROM novels WHERE id = ?", [.text(projectId)]).map { NovelDetails(raw: try parse($0["json"])) }
    }

    private func head(_ projectId: String) throws -> (project: JSONObject, extra: JSONObject)? {
        guard let r = try sql.first("SELECT json, extra FROM novels WHERE id = ?", [.text(projectId)]) else { return nil }
        return (try parse(r["json"]), try parse(r["extra"]))
    }

    /// The whole novel, every collection, rows in the order they were stored. Nil when there is no such novel.
    public func load(_ projectId: String) throws -> NovelSnapshot? {
        guard let h = try head(projectId) else { return nil }
        var collections: [(name: String, rows: [JSONObject])] = []
        for r in try sql.all(
            "SELECT collection, json FROM records WHERE project_id = ? ORDER BY collection, position", [.text(projectId)])
        {
            let name = r["collection"]?.text ?? ""
            let row = try parse(r["json"])
            if collections.last?.name == name { collections[collections.count - 1].rows.append(row) } else {
                collections.append((name, [row]))
            }
        }
        return NovelSnapshot(project: h.project, collections: collections, extra: h.extra)
    }

    /// The novel with only the named collections. Save it only with saveChanges, never with putNovel.
    public func loadPart(_ projectId: String, _ names: [String]) throws -> NovelSnapshot? {
        guard let h = try head(projectId) else { return nil }
        return NovelSnapshot(
            project: h.project, collections: try names.map { ($0, try rowsIn(projectId, $0)) }, extra: h.extra)
    }

    /// One stored record, or nil.
    public func row(_ projectId: String, _ collection: String, _ id: String) throws -> JSONObject? {
        try sql.first(
            "SELECT json FROM records WHERE project_id = ? AND collection = ? AND id = ?",
            [.text(projectId), .text(collection), .text(id)]
        ).map { try parse($0["json"]) }
    }

    /// A collection's records, in the order they were stored.
    public func rowsIn(_ projectId: String, _ collection: String) throws -> [JSONObject] {
        try sql.all(
            "SELECT json FROM records WHERE project_id = ? AND collection = ? ORDER BY position",
            [.text(projectId), .text(collection)]
        ).map { try parse($0["json"]) }
    }

    /// The records of a collection that belong to one chapter or scene (their `nodeId`), found by its index.
    public func rowsForNode(_ projectId: String, _ collection: String, _ nodeId: String) throws -> [JSONObject] {
        try sql.all(
            "SELECT json, position FROM records INDEXED BY records_by_node "
                + "WHERE project_id = ? AND collection = ? AND json_extract(json, '$.nodeId') = ?",
            [.text(projectId), .text(collection), .text(nodeId)]
        )
        .sorted { ($0["position"]?.number ?? 0) < ($1["position"]?.number ?? 0) }
        .map { try parse($0["json"]) }
    }

    /// How many records a collection holds, without reading them.
    public func countIn(_ projectId: String, _ collection: String) throws -> Int {
        Int(
            try sql.first(
                "SELECT COUNT(*) AS n FROM records WHERE project_id = ? AND collection = ?",
                [.text(projectId), .text(collection)])?["n"]?.number ?? 0)
    }

    private func maxPosition(_ projectId: String, _ collection: String) throws -> Int64 {
        let p = try sql.first(
            "SELECT MAX(position) AS p FROM records WHERE project_id = ? AND collection = ?",
            [.text(projectId), .text(collection)])?["p"]?.number
        return p.map { Int64($0) } ?? -1
    }

    // MARK: Writing

    private func insert(_ projectId: String, _ collection: String, _ id: String, _ value: JSONObject, _ position: Int64, _ now: Double) throws {
        try sql.run(
            "INSERT INTO records (project_id, collection, id, json, position, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            [.text(projectId), .text(collection), .text(id), .text(JSON.object(value).stringify()), .int(position), SQLValue(now)])
    }

    private func update(_ projectId: String, _ collection: String, _ id: String, _ value: JSONObject, _ now: Double) throws {
        try sql.run(
            "UPDATE records SET json = ?, updated_at = ? WHERE project_id = ? AND collection = ? AND id = ?",
            [.text(JSON.object(value).stringify()), SQLValue(now), .text(projectId), .text(collection), .text(id)])
    }

    private func remove(_ projectId: String, _ collection: String, _ id: String) throws {
        try sql.run(
            "DELETE FROM records WHERE project_id = ? AND collection = ? AND id = ?",
            [.text(projectId), .text(collection), .text(id)])
    }

    /// Stores a whole novel, replacing any stored version of it, in one transaction. Used by import and restore.
    public func putNovel(_ snapshot: NovelSnapshot) throws {
        let id = snapshot.projectId
        let now = clock()
        try db.transaction {
            try sql.run("DELETE FROM records WHERE project_id = ?", [.text(id)])
            try sql.run(
                "INSERT INTO novels (id, json, extra, updated_at) VALUES (?, ?, ?, ?) "
                    + "ON CONFLICT(id) DO UPDATE SET json = excluded.json, extra = excluded.extra, updated_at = excluded.updated_at",
                [.text(id), .text(JSON.object(snapshot.project).stringify()), .text(JSON.object(snapshot.extra).stringify()), SQLValue(now)])
            for c in snapshot.collections {
                for (i, row) in c.rows.enumerated() { try insert(id, c.name, row.str("id"), row, Int64(i), now) }
            }
        }
        wholly[id, default: 0] += 1
        changed()
    }

    /// Saves the difference between two versions of a novel in one transaction. `before` must be what was read: if
    /// any row it touches was saved differently since, nothing is written and StaleWriteError is thrown.
    public func saveChanges(before: NovelSnapshot, after: NovelSnapshot) throws {
        let id = before.projectId
        guard after.projectId == id else { throw SQLError(message: "Changes must stay within one novel.") }
        let now = clock()
        var wroteNames = Set<String>()
        if after.project.removing("updatedAt") != before.project.removing("updatedAt") { wroteNames.insert("project") }
        try db.transaction {
            guard let stored = try sql.first("SELECT json FROM novels WHERE id = ?", [.text(id)]) else {
                throw StaleWriteError(what: "The novel")
            }
            let storedProject = try parse(stored["json"])
            let review = isReviewCopy(storedProject)
            if after.project != before.project {
                if review { throw PermissionError(description: "Only the owner changes the project itself.") }
                if storedProject != before.project { throw StaleWriteError(what: "The novel") }
                try sql.run(
                    "UPDATE novels SET json = ?, updated_at = ? WHERE id = ?",
                    [.text(JSON.object(after.project).stringify()), SQLValue(now), .text(id)])
            } else {
                try sql.run("UPDATE novels SET updated_at = ? WHERE id = ?", [SQLValue(now), .text(id)])
            }
            var names: [String] = []
            for n in before.collections.map(\.name) + after.collections.map(\.name) where !names.contains(n) { names.append(n) }
            for name in names {
                let oldRows = before.rows(name)
                let newRows = after.rows(name)
                var old: [String: JSONObject] = [:]
                for r in oldRows { old[r.str("id")] = r }
                var next: [String: JSONObject] = [:]
                var nextOrder: [String] = []
                for r in newRows {
                    let k = r.str("id")
                    if next.updateValue(r, forKey: k) == nil { nextOrder.append(k) }
                }
                func expectStored(_ rowId: String) throws {
                    let current = try row(id, name, rowId)
                    let same = old[rowId].map { current == $0 } ?? (current == nil)
                    if !same { throw StaleWriteError(what: "A record in \(name)") }
                }
                var oldOrder: [String] = []
                for r in oldRows where !oldOrder.contains(r.str("id")) { oldOrder.append(r.str("id")) }
                for rowId in oldOrder where next[rowId] == nil {
                    try expectStored(rowId)
                    if review { throw PermissionError(description: readOnlyReview) }
                    try remove(id, name, rowId)
                    wroteNames.insert(name)
                }
                var position = try maxPosition(id, name)
                for rowId in nextOrder {
                    let value = next[rowId]!
                    let was = old[rowId]
                    if let was, was == value { continue }
                    try expectStored(rowId)
                    if review { throw PermissionError(description: readOnlyReview) }
                    wroteNames.insert(name)
                    if was == nil {
                        position += 1
                        try insert(id, name, rowId, value, position, now)
                    } else {
                        try update(id, name, rowId, value, now)
                    }
                }
            }
        }
        wrote(id, wroteNames)
        changed()
    }

    /// Writes several records in one transaction: all of them, or (if any check fails) none. With `touchNovel`, the
    /// novel's `updatedAt` becomes now.
    public func writeRows(_ projectId: String, _ writes: [RowWrite], touchNovel: Bool = true) throws {
        let now = clock()
        try db.transaction {
            guard let head = try sql.first("SELECT json FROM novels WHERE id = ?", [.text(projectId)]) else {
                throw SQLError(message: "That novel is no longer in the library.")
            }
            var project = try parse(head["json"])
            if isReviewCopy(project) && !writes.isEmpty { throw PermissionError(description: readOnlyReview) }
            for w in writes {
                if let expect = w.expect {
                    let stored = try row(projectId, w.collection, w.id)
                    let same = expect.map { stored == $0 } ?? (stored == nil)
                    if !same { throw StaleWriteError(what: "A record in \(w.collection)") }
                }
                if let value = w.value {
                    if try row(projectId, w.collection, w.id) != nil {
                        try update(projectId, w.collection, w.id, value, now)
                    } else {
                        try insert(projectId, w.collection, w.id, value, try maxPosition(projectId, w.collection) + 1, now)
                    }
                } else {
                    try remove(projectId, w.collection, w.id)
                }
            }
            if touchNovel {
                project["updatedAt"] = .number(now)
                try sql.run(
                    "UPDATE novels SET json = ?, updated_at = ? WHERE id = ?",
                    [.text(JSON.object(project).stringify()), SQLValue(now), .text(projectId)])
            }
        }
        wrote(projectId, writes.map(\.collection))
        changed()
    }

    /// Replaces the novel's own details (title, author…). Fields Scriptor does not know are kept by the caller.
    public func putNovelDetails(_ raw: JSONObject) throws {
        let id = raw.str("id")
        guard let stored = try sql.first("SELECT json FROM novels WHERE id = ?", [.text(id)]) else {
            throw StaleWriteError(what: "The novel")
        }
        let was = try parse(stored["json"])
        if isReviewCopy(was) {
            // On a review copy the person may change only what they keep for themselves.
            let keys = Set(was.keys).union(raw.keys)
            if keys.contains(where: { !personal.contains($0) && was[$0] != raw[$0] }) {
                throw PermissionError(description: "Only the owner changes the project itself.")
            }
        }
        try sql.run(
            "UPDATE novels SET json = ?, updated_at = ? WHERE id = ?",
            [.text(JSON.object(raw).stringify()), SQLValue(clock()), .text(id)])
        wrote(id, ["project"])
        changed()
    }

    /// Deletes a novel and everything it owns (its drafts too). Restore points are kept, so it can be brought back.
    public func deleteNovel(_ projectId: String) throws {
        try db.transaction { try sql.run("DELETE FROM novels WHERE id = ?", [.text(projectId)]) }
        wholly[projectId, default: 0] += 1
        changed()
    }

    // MARK: Library numbers

    /// What each novel holds, for the library: counted in the database, without loading any novel.
    public func stats() throws -> [String: NovelStats] {
        let rows = try sql.all(
            """
            SELECT project_id,
              SUM(CASE WHEN collection = 'chapters' THEN COALESCE(json_extract(json, '$.wordCount'), 0) ELSE 0 END) AS words,
              SUM(CASE WHEN collection = 'chapters' AND json_extract(json, '$.kind') = 'chapter' THEN 1 ELSE 0 END) AS chapters,
              SUM(CASE WHEN collection = 'chapters' AND json_extract(json, '$.kind') = 'scene' THEN 1 ELSE 0 END) AS scenes,
              SUM(CASE WHEN collection = 'loreEntries' AND json_extract(json, '$.category') = 'character' THEN 1 ELSE 0 END) AS characters,
              SUM(CASE WHEN collection = 'loreEntries' THEN 1 ELSE 0 END) AS entries,
              SUM(CASE WHEN collection = 'timelineEvents' THEN 1 ELSE 0 END) AS events,
              SUM(CASE WHEN collection = 'plotThreads' THEN 1 ELSE 0 END) AS threads,
              MAX(CASE WHEN collection = 'writingSessions' AND (COALESCE(json_extract(json, '$.added'), 0) > 0
                OR COALESCE(json_extract(json, '$.removed'), 0) > 0) THEN json_extract(json, '$.lastActiveAt') END) AS last_written
            FROM records GROUP BY project_id
            """)
        var out: [String: NovelStats] = [:]
        for r in rows {
            func n(_ k: String) -> Int { Int(r[k]?.number ?? 0) }
            out[r["project_id"]?.text ?? ""] = NovelStats(
                words: Int((r["words"]?.number ?? 0).rounded(.towardZero)), chapters: n("chapters"), scenes: n("scenes"),
                characters: n("characters"), entries: n("entries"), events: n("events"), threads: n("threads"),
                lastWrittenAt: r["last_written"]?.number)
        }
        return out
    }

    /// Every writing session in the library (words added and the day), for the writer's rank. The sample novel is
    /// left out: the writer did not write it.
    public func writingLog() throws -> [(added: Double, day: String?)] {
        try sql.all(
            "SELECT json_extract(r.json, '$.added') AS added, json_extract(r.json, '$.day') AS day FROM records r "
                + "WHERE r.collection = 'writingSessions' AND \(notSample)"
        ).map { ($0["added"]?.number ?? 0, $0["day"]?.text) }
    }

    /// How many chapters and scenes the writer has finished (Final or Published), the sample novel's left out.
    public func finishedChapters() throws -> Int {
        Int(
            try sql.first(
                "SELECT COUNT(*) AS n FROM records r WHERE r.collection = 'chapters' "
                    + "AND json_extract(r.json, '$.status') IN ('final', 'published') AND \(notSample)")?["n"]?.number ?? 0)
    }

    /// One novel's most recently written records, newest first, for its Recent Activity.
    public func recentRows(_ projectId: String, limit: Int = 60) throws
        -> [(collection: String, json: JSONObject, updatedAt: Double)]
    {
        try sql.all(
            "SELECT collection, json, updated_at FROM records "
                + "WHERE project_id = ? AND collection NOT IN ('writingSessions', 'chapterRevisions', 'activity') "
                + "ORDER BY updated_at DESC LIMIT ?",
            [.text(projectId), .int(Int64(limit))]
        ).map { ($0["collection"]?.text ?? "", try parse($0["json"]), $0["updated_at"]?.number ?? 0) }
    }
}

/// Records (as `r`) of novels that are not the sample novel (marked `scriptorSample`).
private let notSample =
    "r.project_id NOT IN (SELECT id FROM novels WHERE json_extract(json, '$.scriptorSample') = 1)"
