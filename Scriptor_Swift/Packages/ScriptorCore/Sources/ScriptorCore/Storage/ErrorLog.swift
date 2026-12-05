// In-memory record of the most recent uncaught errors (FEATURES.md #12). A port of
// ../scriptor_app/src/data/errorLog.ts. It never writes to disk and never sends anything. Messages are not kept:
// they can quote story text. Only the kind of error and where it was caught.

public struct ErrorRecord: Sendable, Equatable {
    public let at: Double
    public let type: String
    public let context: String
}

@MainActor
public final class ErrorLog {
    public static let shared = ErrorLog()

    public let capacity: Int
    public private(set) var entries: [ErrorRecord] = []

    public init(capacity: Int = 50) { self.capacity = capacity }

    public func record(_ error: Error, context: String) {
        entries.append(ErrorRecord(at: nowMillis(), type: String(describing: type(of: error)), context: context))
        if entries.count > capacity { entries.removeFirst(entries.count - capacity) }
    }

    public func clear() { entries.removeAll() }
}

/// The privacy statement shown in Settings (FEATURES.md #14).
public let privacyStatement = """
    Scriptor keeps everything on this iPhone. There is no account, no cloud and no tracking, and the app makes no \
    network requests. Your novels leave the phone only when you save or share a file yourself.
    """
