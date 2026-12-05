import Foundation

// THE SAMPLE NOVEL: "The Drowned Road", fifteen chapters in three parts (about 10,000 words) with cast, places,
// factions, relationships, plot threads, chapter plans and a timeline (FEATURES.md #3). A port of
// ../scriptor_app/src/data/sampleNovel.ts. Each time it is added it gets new ids for everything.

public let sampleNovelTitle = "The Drowned Road"

/// Set once the first start on this device has been dealt with: it is never added again by itself.
public let sampleNovelSetting = "library.sampleNovel"

/// Marks the sample novel, so the writer's rank never counts what Scriptor wrote.
public let sampleMarker = "scriptorSample"

/// The bundled `.novel.json` of the sample novel.
public func sampleNovelFile() throws -> JSON {
    guard let url = Bundle.module.url(forResource: "the-drowned-road.novel", withExtension: "json") else {
        throw SnapshotError(reason: "the sample novel is missing from the app")
    }
    return try JSON.parse(Array(try Data(contentsOf: url)))
}

public func sampleNovel(_ file: JSON, now: Double, title: String = sampleNovelTitle, createId: () -> String = newId)
    throws -> NovelSnapshot
{
    let source = try NovelSnapshot.fromJSON(file, createId: createId)
    var copy = copyNovel(source, title: title, now: now, createId: createId)
    // The sample is credited to the app it ships with.
    copy.project["author"] = "Scriptor"
    copy.project[sampleMarker] = true
    return copy
}

@discardableResult
public func addSampleNovel(_ store: NovelStore, _ file: JSON, now: Double, title: String = sampleNovelTitle) throws
    -> String
{
    let s = try sampleNovel(file, now: now, title: title)
    try store.putNovel(s)
    return s.projectId
}

/// On the first start on this device, an empty library gets the sample novel; a library with novels is never
/// touched. Returns the new novel's id, or nil when it was not added.
@discardableResult
public func addSampleNovelOnFirstStart(_ store: NovelStore, _ settings: SettingsStore, _ file: JSON, now: Double)
    throws -> String?
{
    if try settings.read(sampleNovelSetting) != nil { return nil }
    let empty = try store.listNovels().isEmpty
    // Recorded first: if adding fails, the app still starts and does not try again on every start.
    try settings.write(sampleNovelSetting, .string(empty ? "added" : "not added (the library had novels)"))
    return empty ? try addSampleNovel(store, file, now: now) : nil
}
