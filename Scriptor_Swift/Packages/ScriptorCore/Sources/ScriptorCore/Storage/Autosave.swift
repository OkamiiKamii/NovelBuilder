// AUTOSAVE: changes are saved shortly after they stop, without a Save button to forget (FEATURES.md #4, #6).
// A port of ../scriptor_app/src/data/autosave.ts.
//
// Each change is scheduled under a key (what it changes); a newer change to the same key replaces the waiting one. A
// write that throws is kept and tried again after 2, 5, 15 and then every 30 seconds, and `status` says so. The status
// is "saved" only when every write has actually completed.

public enum SaveState: Sendable, Equatable {
    case saved, pending, saving, failed

    /// The save-status pill's words.
    public var label: String {
        switch self {
        case .saved: "Saved on this device"
        case .pending: "Unsaved changes"
        case .saving: "Saving…"
        case .failed: "Not saved"
        }
    }
}

public struct SaveStatus: Sendable, Equatable {
    public var state: SaveState
    public var lastSaved: Double?
    /// Why the last attempt failed, in words.
    public var error: String?
    /// When the failed save will be tried again on its own.
    public var nextRetry: Double?
}

/// Runs something later. The app uses `TaskScheduler`; tests use a manual clock.
@MainActor
public protocol SaveScheduler {
    /// Returns a function that cancels it.
    func after(milliseconds: Int, _ action: @escaping @MainActor () -> Void) -> () -> Void
}

@MainActor
public struct TaskScheduler: SaveScheduler {
    public init() {}
    public func after(milliseconds: Int, _ action: @escaping @MainActor () -> Void) -> () -> Void {
        let task = Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(milliseconds))
            if !Task.isCancelled { action() }
        }
        return { task.cancel() }
    }
}

@MainActor
public final class SaveController {
    public typealias Write = () throws -> Void

    private var waiting: [String: (token: Int, write: Write)] = [:]
    private var timers: [String: () -> Void] = [:]
    private var attempts: [String: Int] = [:]
    private var errors: [(key: String, message: String)] = []
    private var listeners: [Int: () -> Void] = [:]
    private var nextListener = 0
    private var nextToken = 0
    private var writing = false
    private var lastSaved: Double?
    private var nextRetry: Double?

    public let delayMs: Int
    public let retryDelaysMs: [Int]
    private let clock: () -> Double
    private let scheduler: SaveScheduler

    public init(
        delayMs: Int = 600, retryDelaysMs: [Int] = [2000, 5000, 15000, 30000], clock: @escaping () -> Double = nowMillis,
        scheduler: SaveScheduler = TaskScheduler()
    ) {
        self.delayMs = delayMs
        self.retryDelaysMs = retryDelaysMs
        self.clock = clock
        self.scheduler = scheduler
    }

    public var status: SaveStatus {
        if let last = errors.last {
            return SaveStatus(state: .failed, lastSaved: lastSaved, error: last.message, nextRetry: nextRetry)
        }
        let state: SaveState = writing ? .saving : waiting.isEmpty ? .saved : .pending
        return SaveStatus(state: state, lastSaved: lastSaved)
    }

    public var hasUnsaved: Bool { !waiting.isEmpty }

    public func subscribe(_ listener: @escaping () -> Void) -> () -> Void {
        let id = nextListener
        nextListener += 1
        listeners[id] = listener
        return { [weak self] in self?.listeners[id] = nil }
    }

    private func notify() { for l in listeners.values { l() } }

    private func setWaiting(_ key: String, _ write: @escaping Write) -> Int {
        nextToken += 1
        waiting[key] = (nextToken, write)
        return nextToken
    }

    private func clearError(_ key: String) { errors.removeAll { $0.key == key } }

    /// Saves `write` after the delay without further changes to `key`.
    public func schedule(_ key: String, _ write: @escaping Write) {
        _ = setWaiting(key, write)
        clearError(key)
        attempts[key] = nil
        cancelTimer(key)
        timers[key] = scheduler.after(milliseconds: delayMs) { [weak self] in _ = self?.run(key) }
        notify()
    }

    /// Saves `write` now. Returns whether it was saved; if not, it stays queued and is retried.
    @discardableResult
    public func saveNow(_ key: String, _ write: @escaping Write) -> Bool {
        _ = setWaiting(key, write)
        cancelTimer(key)
        return run(key)
    }

    /// Tries every waiting or failed save now (leaving a screen, the app going to the background). Returns whether
    /// everything is saved.
    @discardableResult
    public func flush() -> Bool {
        for key in Array(waiting.keys) {
            cancelTimer(key)
            run(key)
        }
        return waiting.isEmpty
    }

    /// "Retry" on a failed save.
    @discardableResult
    public func retry() -> Bool { flush() }

    private func cancelTimer(_ key: String) {
        timers.removeValue(forKey: key)?()
    }

    @discardableResult
    private func run(_ key: String) -> Bool {
        guard let entry = waiting[key] else { return true }
        timers[key] = nil
        writing = true
        notify()
        defer {
            writing = false
            notify()
        }
        do {
            try entry.write()
            if waiting[key]?.token == entry.token { waiting[key] = nil }
            clearError(key)
            attempts[key] = nil
            lastSaved = clock()
            if errors.isEmpty { nextRetry = nil }
            return true
        } catch {
            let attempt = (attempts[key] ?? 0) + 1
            attempts[key] = attempt
            // A key that failed before keeps its place, as a JavaScript Map does, so the pill shows what Android shows.
            if let i = errors.firstIndex(where: { $0.key == key }) {
                errors[i].message = describeFailure(error)
            } else {
                errors.append((key, describeFailure(error)))
            }
            let wait = retryDelaysMs[min(attempt - 1, retryDelaysMs.count - 1)]
            nextRetry = clock() + Double(wait)
            cancelTimer(key)
            timers[key] = scheduler.after(milliseconds: wait) { [weak self] in _ = self?.run(key) }
            return false
        }
    }

    public func dispose() {
        flush()
        for cancel in timers.values { cancel() }
        timers.removeAll()
    }
}

/// Messages can quote story text: keep the reason short and never log it.
private func describeFailure(_ e: Error) -> String {
    let text = String(describing: e)
    return text.count > 200 ? String(text.prefix(200)) + "…" : text
}
