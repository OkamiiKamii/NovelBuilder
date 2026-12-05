import Foundation

// The app's local library: one SQLite file on this device. Nothing here talks to a network.
// A port of ../scriptor_app/src/data/database.ts, with the same schema (FEATURES.md #1, #2, #5).
//
// Every save is a transaction, and the file is opened so that a committed save is on disk before it counts as saved
// (synchronous = FULL with write-ahead logging): a crash or power cut leaves the old state or the new one, never half.

/// Thrown when the library cannot be opened. The file is left exactly as it was.
public struct DatabaseOpenError: Error, CustomStringConvertible {
    public let reason: String
    public var description: String { reason }
}

/// One schema step. A step is never edited once released: changes are new steps.
public struct Migration: Sendable {
    public let version: Int
    public let name: String
    public let statements: [String]
}

/// The library's schema, version by version, identical to Android's. Records are stored whole, as JSON, one row per
/// record, so fields and collections this version does not know survive saving.
public let migrations: [Migration] = [
    Migration(
        version: 1, name: "library, records, settings, drafts and restore points",
        statements: [
            "CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
            "CREATE TABLE novels (id TEXT PRIMARY KEY, json TEXT NOT NULL, extra TEXT NOT NULL, updated_at INTEGER NOT NULL)",
            "CREATE TABLE records ("
                + "project_id TEXT NOT NULL REFERENCES novels(id) ON DELETE CASCADE, "
                + "collection TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, position INTEGER NOT NULL, "
                + "updated_at INTEGER NOT NULL, PRIMARY KEY (project_id, collection, id)) WITHOUT ROWID",
            "CREATE INDEX records_in_order ON records (project_id, collection, position)",
            "CREATE TABLE settings (key TEXT PRIMARY KEY, json TEXT NOT NULL)",
            "CREATE TABLE drafts ("
                + "project_id TEXT NOT NULL REFERENCES novels(id) ON DELETE CASCADE, key TEXT NOT NULL, json TEXT NOT NULL, "
                + "base_rev INTEGER, updated_at INTEGER NOT NULL, PRIMARY KEY (project_id, key))",
            "CREATE TABLE restore_points ("
                + "id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL, reason TEXT NOT NULL, "
                + "created_at INTEGER NOT NULL, snapshot TEXT NOT NULL)",
            "CREATE INDEX restore_points_by_novel ON restore_points (project_id, created_at)",
        ]),
    Migration(
        version: 2, name: "records found by the chapter they belong to",
        statements: [
            "CREATE INDEX records_by_node ON records (project_id, collection, json_extract(json, '$.nodeId'))"
        ]),
]

public let latestSchemaVersion = migrations.last!.version

/// How to reach the library file.
public protocol LibraryFile {
    /// Whether the file already exists and holds something.
    func existsWithData() -> Bool
    func open() throws -> SQLConnection
    /// Copies the (checkpointed) file to `<file><suffix>` beside it.
    func copyBeside(suffix: String) throws
    /// Where it is, for Settings. Nil for an in-memory library.
    var location: String? { get }
}

/// The library file on disk.
public struct DiskLibraryFile: LibraryFile {
    public let path: String
    public init(path: String) { self.path = path }

    public func existsWithData() -> Bool {
        let size = (try? FileManager.default.attributesOfItem(atPath: path)[.size] as? NSNumber)?.intValue ?? 0
        return size > 0
    }

    public func open() throws -> SQLConnection {
        try FileManager.default.createDirectory(
            atPath: (path as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
        return try SQLConnection(path: path)
    }

    /// Copies to a temporary name first and then renames it, so a copy is either whole or absent (the app can be
    /// stopped mid-copy). An earlier copy with the same name is kept: the new one gets a number (`.before-v2.1`).
    public func copyBeside(suffix: String) throws {
        let fm = FileManager.default
        let temp = path + suffix + ".tmp"
        if fm.fileExists(atPath: temp) { try fm.removeItem(atPath: temp) }  // Our own half-written copy.
        try fm.copyItem(atPath: path, toPath: temp)
        var target = path + suffix
        var n = 0
        while fm.fileExists(atPath: target) {
            n += 1
            target = path + suffix + ".\(n)"
        }
        try fm.moveItem(atPath: temp, toPath: target)
    }

    public var location: String? { path }
}

/// A library that lives only in memory (tests, previews).
public struct MemoryLibraryFile: LibraryFile {
    public init() {}
    public func existsWithData() -> Bool { false }
    public func open() throws -> SQLConnection { try SQLConnection(path: ":memory:") }
    public func copyBeside(suffix: String) throws {}
    public var location: String? { nil }
}

public final class AppDatabase {
    public let raw: SQLConnection
    public let location: String?
    private var depth = 0

    private init(raw: SQLConnection, location: String?) {
        self.raw = raw
        self.location = location
    }

    /// Opens (and if needed creates or upgrades) the library.
    ///
    /// Before upgrading an existing library, a copy of the file is kept next to it (`<file>.before-v<N>`). A library
    /// made by a newer version of the app is refused, untouched.
    public static func open(_ file: LibraryFile, steps: [Migration] = migrations) throws -> AppDatabase {
        let latest = steps.last!.version
        let existed = file.existsWithData()
        let raw: SQLConnection
        do { raw = try file.open() } catch {
            throw DatabaseOpenError(reason: "The library file could not be opened (\(error)).")
        }
        do {
            let version = try userVersion(raw)
            if version > latest {
                throw DatabaseOpenError(
                    reason: "This library was saved by a newer version of Scriptor (schema \(version); this app knows "
                        + "up to \(latest)). Update the app to open it. Nothing was changed.")
            }
            if existed && version < latest && version > 0 {
                try raw.exec("PRAGMA wal_checkpoint(TRUNCATE)")
                try file.copyBeside(suffix: ".before-v\(latest)")
            }
            let app = AppDatabase(raw: raw, location: file.location)
            try app.configure(onDisk: file.location != nil)
            try app.migrate(from: version, steps: steps)
            return app
        } catch {
            raw.close()
            throw error
        }
    }

    public var schemaVersion: Int { (try? userVersion(raw)) ?? 0 }

    private func configure(onDisk: Bool) throws {
        try raw.exec("PRAGMA foreign_keys = ON")
        if onDisk {
            try raw.exec("PRAGMA journal_mode = WAL")
            try raw.exec("PRAGMA synchronous = FULL")
        }
    }

    private func migrate(from: Int, steps: [Migration]) throws {
        for step in steps where step.version > from {
            try transaction {
                for sql in step.statements { try raw.exec(sql) }
                try raw.exec("PRAGMA user_version = \(step.version)")
            }
        }
    }

    /// Runs `action` as one transaction: all of it is saved, or (if it throws) none of it. A transaction started
    /// inside another joins the outer one.
    @discardableResult
    public func transaction<T>(_ action: () throws -> T) throws -> T {
        if depth > 0 { return try action() }
        try raw.exec("BEGIN IMMEDIATE")
        depth += 1
        defer { depth -= 1 }
        do {
            let result = try action()
            try raw.exec("COMMIT")
            return result
        } catch {
            try? raw.exec("ROLLBACK")
            throw error
        }
    }

    public func close() { raw.close() }
}

private func userVersion(_ db: SQLConnection) throws -> Int {
    Int(try db.first("PRAGMA user_version")?["user_version"]?.number ?? 0)
}

/// Milliseconds since 1970, as the Android app stores times.
public func nowMillis() -> Double { (Date().timeIntervalSince1970 * 1000).rounded(.down) }
