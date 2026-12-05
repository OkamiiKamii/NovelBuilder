import Testing
@testable import ScriptorCore

/// A scheduler whose time moves only when the test says.
@MainActor
final class ManualScheduler: SaveScheduler {
    var now = 0
    private var jobs: [(at: Int, id: Int, action: @MainActor () -> Void)] = []
    private var nextId = 0

    func after(milliseconds: Int, _ action: @escaping @MainActor () -> Void) -> () -> Void {
        nextId += 1
        let id = nextId
        jobs.append((now + milliseconds, id, action))
        return { [weak self] in self?.jobs.removeAll { $0.id == id } }
    }

    func advance(_ ms: Int) {
        let end = now + ms
        while let next = jobs.filter({ $0.at <= end }).min(by: { $0.at < $1.at }) {
            jobs.removeAll { $0.id == next.id }
            now = next.at
            next.action()
        }
        now = end
    }
}

struct Boom: Error {}

@MainActor
@Suite struct AutosaveTests {
    let clock = ManualScheduler()

    func controller() -> SaveController {
        let c = clock
        return SaveController(clock: { Double(c.now) }, scheduler: c)
    }

    @Test func savesShortlyAfterChangesStopAndOnlyTheLatest() {
        let c = controller()
        var saved: [String] = []
        c.schedule("chapter") { saved.append("one") }
        clock.advance(400)
        c.schedule("chapter") { saved.append("two") }
        #expect(c.status.state == .pending)
        clock.advance(599)
        #expect(saved.isEmpty)
        clock.advance(1)
        #expect(saved == ["two"])
        #expect(c.status.state == .saved && c.status.lastSaved == 1000)
    }

    @Test func aFailedSaveIsRetriedAfter2_5_15_thenEvery30Seconds() {
        let c = controller()
        var tries: [Int] = []
        var fails = 5
        c.schedule("k") {
            tries.append(clock.now)
            if fails > 0 { fails -= 1; throw Boom() }
        }
        clock.advance(600)
        #expect(c.status.state == .failed && c.status.nextRetry == 2600)
        #expect(c.status.state.label == "Not saved")
        clock.advance(2000 + 5000 + 15000 + 30000 + 30000)
        #expect(tries == [600, 2600, 7600, 22600, 52600, 82600])
        #expect(c.status.state == .saved)
    }

    @Test func flushSavesEverythingNow() {
        let c = controller()
        var saved = 0
        c.schedule("a") { saved += 1 }
        c.schedule("b") { saved += 1 }
        #expect(c.flush())
        #expect(saved == 2 && !c.hasUnsaved)
        clock.advance(10_000)
        #expect(saved == 2)
    }

    @Test func saveNowReportsFailureAndKeepsTheWrite() {
        let c = controller()
        #expect(!c.saveNow("k") { throw Boom() })
        #expect(c.hasUnsaved)
        var ok = false
        c.schedule("k") { ok = true }
        #expect(c.status.state == .pending)
        clock.advance(600)
        #expect(ok)
    }
}

@MainActor
@Test func aRepeatedFailureKeepsItsPlaceInTheMessages() {
    let clock = ManualScheduler()
    let c = SaveController(clock: { Double(clock.now) }, scheduler: clock)
    struct Named: Error, CustomStringConvertible { let description: String }
    c.saveNow("a") { throw Named(description: "a failed") }
    c.saveNow("b") { throw Named(description: "b failed") }
    c.saveNow("a") { throw Named(description: "a again") }
    #expect(c.status.error == "b failed")
}
