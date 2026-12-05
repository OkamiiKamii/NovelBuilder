// Crash-recovery drafts, restore points and device settings. Ports of ../scriptor_app/src/data/draftStore.ts and
// settingsStore.ts (FEATURES.md #8, #9, #10).

/// Work not saved yet, kept so a crash cannot lose it: what was in an editor moments ago.
public struct Draft: Sendable, Equatable {
    public let projectId: String
    /// What it is a draft of, e.g. `chapter:<id>`.
    public let key: String
    public let value: JSON
    /// The saved revision it was typed on top of, when the thing has revisions.
    public let baseRev: Int?
    public let updatedAt: Double
}

/// Crash-recovery copies. An editor writes one often while there is unsaved work and removes it once saved. On the
/// next opening a draft still here is offered back ("keep or discard"). Drafts never replace saved work on their own.
public final class DraftStore {
    private let db: AppDatabase
    private let clock: () -> Double

    public init(db: AppDatabase, clock: @escaping () -> Double = nowMillis) {
        self.db = db
        self.clock = clock
    }

    public func put(_ projectId: String, _ key: String, _ value: JSON, baseRev: Int? = nil) throws {
        try db.raw.run(
            "INSERT INTO drafts (project_id, key, json, base_rev, updated_at) VALUES (?, ?, ?, ?, ?) "
                + "ON CONFLICT(project_id, key) DO UPDATE SET json = excluded.json, base_rev = excluded.base_rev, "
                + "updated_at = excluded.updated_at",
            [.text(projectId), .text(key), .text(value.stringify()), baseRev.map { .int(Int64($0)) } ?? .null, SQLValue(clock())])
    }

    public func get(_ projectId: String, _ key: String) throws -> Draft? {
        try db.raw.first("SELECT * FROM drafts WHERE project_id = ? AND key = ?", [.text(projectId), .text(key)]).map(toDraft)
    }

    /// Every draft left in a novel: work that was not saved before the app stopped.
    public func leftIn(_ projectId: String) throws -> [Draft] {
        try db.raw.all("SELECT * FROM drafts WHERE project_id = ? ORDER BY updated_at", [.text(projectId)]).map(toDraft)
    }

    public func discard(_ projectId: String, _ key: String) throws {
        try db.raw.run("DELETE FROM drafts WHERE project_id = ? AND key = ?", [.text(projectId), .text(key)])
    }

    private func toDraft(_ r: SQLRow) -> Draft {
        let text = r["json"]?.text ?? ""
        return Draft(
            projectId: r["project_id"]?.text ?? "", key: r["key"]?.text ?? "",
            value: (try? JSON.parse(text)) ?? .string(text),  // Kept as text rather than lost.
            baseRev: r["base_rev"]?.number.map { Int($0) }, updatedAt: r["updated_at"]?.number ?? 0)
    }
}

/// A whole-novel copy kept before something replaces the novel (a delete, an import over it, a restore).
public struct RestorePoint: Sendable, Equatable {
    public let id: String
    public let projectId: String
    public let title: String
    public let reason: String
    public let createdAt: Double
}

public final class RestorePointStore {
    private let db: AppDatabase
    private let clock: () -> Double
    /// How many restore points each novel keeps; the oldest beyond this are removed.
    public let keepPerNovel: Int

    public init(db: AppDatabase, clock: @escaping () -> Double = nowMillis, keepPerNovel: Int = 20) {
        self.db = db
        self.clock = clock
        self.keepPerNovel = keepPerNovel
    }

    public func add(id: String, snapshot: JSON, title: String, reason: String) throws {
        let projectId = snapshot.objectValue?.map("project")?.str("id") ?? ""
        try db.transaction {
            try db.raw.run(
                "INSERT INTO restore_points (id, project_id, title, reason, created_at, snapshot) VALUES (?, ?, ?, ?, ?, ?)",
                [.text(id), .text(projectId), .text(title), .text(reason), SQLValue(clock()), .text(snapshot.stringify())])
            try db.raw.run(
                "DELETE FROM restore_points WHERE project_id = ? AND id NOT IN "
                    + "(SELECT id FROM restore_points WHERE project_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)",
                [.text(projectId), .text(projectId), .int(Int64(keepPerNovel))])
        }
    }

    public func list(_ projectId: String? = nil) throws -> [RestorePoint] {
        let sql =
            "SELECT id, project_id, title, reason, created_at FROM restore_points "
            + (projectId == nil ? "" : "WHERE project_id = ? ") + "ORDER BY created_at DESC, rowid DESC"
        return try db.raw.all(sql, projectId.map { [.text($0)] } ?? []).map {
            RestorePoint(
                id: $0["id"]?.text ?? "", projectId: $0["project_id"]?.text ?? "", title: $0["title"]?.text ?? "",
                reason: $0["reason"]?.text ?? "", createdAt: $0["created_at"]?.number ?? 0)
        }
    }

    /// The novel as it was, as a `.novel.json` document. Nil when there is no such restore point.
    public func snapshotJSON(_ id: String) throws -> JSON? {
        guard let r = try db.raw.first("SELECT snapshot FROM restore_points WHERE id = ?", [.text(id)]) else { return nil }
        return try JSON.parse(r["snapshot"]?.text ?? "")
    }

    public func remove(_ id: String) throws {
        try db.raw.run("DELETE FROM restore_points WHERE id = ?", [.text(id)])
    }
}

/// Settings of the app itself, by key, each a JSON value. Kept on this device.
public final class SettingsStore {
    private let db: AppDatabase
    public init(db: AppDatabase) { self.db = db }

    /// Nil when unset, stored as null, or damaged (a damaged value is replaced on the next save).
    public func read(_ key: String) throws -> JSON? {
        guard let r = try db.raw.first("SELECT json FROM settings WHERE key = ?", [.text(key)]) else { return nil }
        guard let v = try? JSON.parse(r["json"]?.text ?? ""), !v.isNull else { return nil }
        return v
    }

    public func write(_ key: String, _ value: JSON) throws {
        try db.raw.run(
            "INSERT INTO settings (key, json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET json = excluded.json",
            [.text(key), .text(value.stringify())])
    }
}

/// The novel open on this device, reopened at the next start (FEATURES.md #10).
public let openNovelSettingKey = "library.openNovel"
