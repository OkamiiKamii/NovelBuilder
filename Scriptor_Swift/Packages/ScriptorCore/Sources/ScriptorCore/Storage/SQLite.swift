// The few things the library needs from SQLite. A port of ../scriptor_app/src/data/sql.ts.
// On Apple platforms this is the system SQLite; on Windows (tests only) the bundled copy in CSQLite.
// Everything is synchronous: a save is one short transaction, finished before the next change is taken.

#if canImport(SQLite3)
import SQLite3
#else
import CSQLite
#endif

public enum SQLValue: Sendable, Equatable {
    case null
    case int(Int64)
    case double(Double)
    case text(String)

    public var text: String? { if case .text(let s) = self { s } else { nil } }
    /// Numbers as JavaScript sees them.
    public var number: Double? {
        switch self {
        case .int(let i): Double(i)
        case .double(let d): d
        default: nil
        }
    }
}

extension SQLValue: ExpressibleByStringLiteral, ExpressibleByIntegerLiteral, ExpressibleByNilLiteral {
    public init(stringLiteral value: String) { self = .text(value) }
    public init(integerLiteral value: Int64) { self = .int(value) }
    public init(nilLiteral: ()) { self = .null }
}

public typealias SQLRow = [String: SQLValue]

public struct SQLError: Error, CustomStringConvertible {
    public let message: String
    public var description: String { message }
}

private let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

/// One open SQLite file. Not thread-safe: the app keeps one connection, owned by one actor (PLAN.md).
public final class SQLConnection {
    private var handle: OpaquePointer?

    /// `path` ":memory:" opens a library that lives only in memory (tests).
    public init(path: String) throws {
        var db: OpaquePointer?
        let flags = SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_FULLMUTEX
        let rc = sqlite3_open_v2(path, &db, flags, nil)
        guard rc == SQLITE_OK, let db else {
            let msg = db.map { String(cString: sqlite3_errmsg($0)) } ?? "code \(rc)"
            sqlite3_close(db)
            throw SQLError(message: msg)
        }
        handle = db
        sqlite3_busy_timeout(db, 5000)
    }

    deinit { close() }

    public func close() {
        if let h = handle { sqlite3_close_v2(h) }
        handle = nil
    }

    private var db: OpaquePointer {
        get throws {
            guard let handle else { throw SQLError(message: "The library is closed.") }
            return handle
        }
    }

    private func error(_ db: OpaquePointer) -> SQLError { SQLError(message: String(cString: sqlite3_errmsg(db))) }

    /// Runs statements with no parameters and no results (schema, pragmas).
    public func exec(_ sql: String) throws {
        let db = try db
        guard sqlite3_exec(db, sql, nil, nil, nil) == SQLITE_OK else { throw error(db) }
    }

    /// Runs one statement with parameters.
    public func run(_ sql: String, _ params: [SQLValue] = []) throws {
        _ = try all(sql, params)
    }

    /// Every row, keyed by column name.
    public func all(_ sql: String, _ params: [SQLValue] = []) throws -> [SQLRow] {
        let db = try db
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else { throw error(db) }
        defer { sqlite3_finalize(stmt) }
        for (i, p) in params.enumerated() {
            let n = Int32(i + 1)
            let rc: Int32
            switch p {
            case .null: rc = sqlite3_bind_null(stmt, n)
            case .int(let v): rc = sqlite3_bind_int64(stmt, n, v)
            case .double(let v): rc = sqlite3_bind_double(stmt, n, v)
            // With the byte count, so text holding a NUL character is kept whole.
            case .text(let v): rc = sqlite3_bind_text(stmt, n, v, Int32(v.utf8.count), transient)
            }
            guard rc == SQLITE_OK else { throw error(db) }
        }
        var rows: [SQLRow] = []
        while true {
            let rc = sqlite3_step(stmt)
            if rc == SQLITE_DONE { break }
            guard rc == SQLITE_ROW else { throw error(db) }
            var row: SQLRow = [:]
            for c in 0..<sqlite3_column_count(stmt) {
                let name = String(cString: sqlite3_column_name(stmt, c))
                switch sqlite3_column_type(stmt, c) {
                case SQLITE_INTEGER: row[name] = .int(sqlite3_column_int64(stmt, c))
                case SQLITE_FLOAT: row[name] = .double(sqlite3_column_double(stmt, c))
                case SQLITE_NULL: row[name] = .null
                default:
                    let count = Int(sqlite3_column_bytes(stmt, c))
                    if let p = sqlite3_column_text(stmt, c) {
                        row[name] = .text(String(decoding: UnsafeBufferPointer(start: p, count: count), as: UTF8.self))
                    } else {
                        row[name] = .text("")
                    }
                }
            }
            rows.append(row)
        }
        return rows
    }

    public func first(_ sql: String, _ params: [SQLValue] = []) throws -> SQLRow? {
        try all(sql, params).first
    }
}

extension SQLValue {
    /// A number in JavaScript's terms as an SQL value: whole numbers as integers.
    public init(_ n: Double) {
        if n.rounded() == n, abs(n) < 9.0e15 { self = .int(Int64(n)) } else { self = .double(n) }
    }
}
