// The collections of a novel, as named in `.novel.json` files (format version 4), in the order files are written.
// A port of ../scriptor_app/src/domain/snapshot/collections.ts.
//
// Every collection is kept through import and export, including ones with no screens and ones never used (the
// original web app's assistant data). A collection not listed here at all, from a newer app, is kept too.

public enum CollectionRole: Sendable { case core, later, retired }

public let novelCollections: [(name: String, role: CollectionRole)] = [
    ("chapters", .core), ("characters", .later), ("loreEntries", .core), ("outlines", .later),
    ("writingSessions", .later), ("goals", .later), ("chapterPlans", .core), ("chapterBranches", .later),
    ("chapterContents", .later), ("chapterRevisions", .later), ("loreSchemas", .core), ("loreLinks", .core),
    ("characterRelations", .core), ("relationSettings", .later), ("savedViews", .core), ("storyCalendars", .core),
    ("timelineEvents", .core), ("alternateHistories", .later), ("plotThreads", .core), ("structureMarkers", .later),
    ("canonFacts", .core), ("continuityRules", .later), ("continuityResolutions", .core), ("systems", .core),
    ("systemSheets", .core), ("progressSnapshots", .later), ("progressCategories", .core), ("progressChanges", .core),
    ("placeSettings", .later), ("worldMaps", .later), ("mapPins", .later), ("travelSettings", .later),
    ("journeys", .core), ("projectModules", .later), ("moduleRecords", .later), ("brainstorms", .retired),
    ("ideas", .retired), ("characterProfiles", .later), ("characterSecrets", .later), ("characterNotes", .later),
    ("characterHistory", .later), ("characterTemplates", .later), ("bookMatter", .later), ("members", .core),
    ("comments", .core), ("suggestions", .core), ("activity", .core),
]

public let knownCollectionNames: Set<String> = Set(novelCollections.map(\.name))
