// A whole novel as one JSON document: its details and every record it owns, grouped by collection. The unit of backup,
// export, import and duplication, in the same `.novel.json` format the Android app writes (format version 4).
// A port of ../scriptor_app/src/domain/snapshot/novelSnapshot.ts.
//
// It keeps everything: collections, record fields and top-level keys this version does not know. Reading and then
// writing a file changes nothing but the upgrades below.

/// Why a file cannot be read as a novel. Nothing is imported when this is thrown.
public struct SnapshotError: Error, Equatable, CustomStringConvertible {
    public let reason: String
    public var description: String { "This file cannot be opened: \(reason)." }
}

public let snapshotFormat = "novel-builder/project"

/// The version Scriptor reads and writes. Versions 1–3 are upgraded on the way in; newer ones are refused.
public let currentSnapshotVersion = 4

private let knownTopLevel: Set<String> = ["format", "version", "exportedAt", "project", "collections"]

public struct NovelSnapshot: Sendable, Equatable {
    public var project: JSONObject
    /// Collection name → rows, in the order they were read (JavaScript object order).
    public private(set) var collections: [(name: String, rows: [JSONObject])]
    public var exportedAt: Double
    /// Top-level keys of the file other than the known ones, kept as they were.
    public let extra: JSONObject

    public init(
        project: JSONObject, collections: [(name: String, rows: [JSONObject])], exportedAt: Double = 0,
        extra: JSONObject = JSONObject()
    ) {
        self.project = project
        self.exportedAt = exportedAt
        self.extra = extra
        // Same ordering rule as JavaScript object keys (array-index names first), so iteration matches Android.
        var o = JSONObject()
        for c in collections { o[c.name] = .array(c.rows.map(JSON.object)) }
        self.collections = o.map { ($0.key, $0.value.arrayValue!.map { $0.objectValue! }) }
    }

    public static func == (a: NovelSnapshot, b: NovelSnapshot) -> Bool {
        a.project == b.project && a.exportedAt == b.exportedAt && a.extra == b.extra
            && a.collections.count == b.collections.count
            && a.collections.allSatisfy { c in b.rows(c.name) == c.rows && b.has(c.name) }
    }

    public var projectId: String { project.str("id") }

    public func has(_ collection: String) -> Bool { collections.contains { $0.name == collection } }

    public func rows(_ collection: String) -> [JSONObject] {
        collections.first { $0.name == collection }?.rows ?? []
    }

    /// Collections Scriptor has never heard of that hold rows. They are kept and exported unchanged.
    public var unknownCollections: [String] {
        collections.filter { !knownCollectionNames.contains($0.name) && !$0.rows.isEmpty }.map(\.name)
    }

    /// The same snapshot with one collection's rows replaced (or added at the end).
    public func withRows(_ collection: String, _ rows: [JSONObject]) -> NovelSnapshot {
        var c = collections
        if let i = c.firstIndex(where: { $0.name == collection }) { c[i].rows = rows } else { c.append((collection, rows)) }
        return NovelSnapshot(project: project, collections: c, exportedAt: exportedAt, extra: extra)
    }

    public func withCollections(_ c: [(name: String, rows: [JSONObject])]) -> NovelSnapshot {
        NovelSnapshot(project: project, collections: c, exportedAt: exportedAt, extra: extra)
    }

    /// Replaces (by id) or adds one row.
    public func putRow(_ collection: String, _ row: JSONObject) -> NovelSnapshot {
        var list = rows(collection)
        if let at = list.firstIndex(where: { $0["id"] == row["id"] }) { list[at] = row } else { list.append(row) }
        return withRows(collection, list)
    }

    /// The `.novel.json` document.
    public func toJSON(exportedAt: Double? = nil) -> JSON {
        var cols = JSONObject()
        // Every known collection is written, empty or not, in the format's order; then the unknown ones.
        for (name, _) in novelCollections { cols[name] = .array(rows(name).map(JSON.object)) }
        for c in collections where !knownCollectionNames.contains(c.name) { cols[c.name] = .array(c.rows.map(JSON.object)) }
        var out = extra
        out["format"] = .string(snapshotFormat)
        out["version"] = .number(Double(currentSnapshotVersion))
        out["exportedAt"] = .number(exportedAt ?? self.exportedAt)
        out["project"] = .object(project)
        out["collections"] = .object(cols)
        return .object(out)
    }

    /// Reads a decoded `.novel.json` file. Throws SnapshotError with a reason when it cannot be read safely; nothing
    /// is partly read.
    public static func fromJSON(_ json: JSON, createId: () -> String = newId) throws -> NovelSnapshot {
        guard let file = json.objectValue else { throw SnapshotError(reason: "it is not a JSON object") }
        guard file["format"]?.stringValue == snapshotFormat else { throw SnapshotError(reason: "it is not a novel file") }
        guard case .number(let version)? = file["version"] else {
            throw SnapshotError(reason: "it does not say which version of the format it uses")
        }
        if version > Double(currentSnapshotVersion) {
            throw SnapshotError(
                reason: "it was made by a newer version of the app (format \(jsNumber(version)); Scriptor reads up to "
                    + "\(currentSnapshotVersion))")
        }
        guard let project = file.map("project") else { throw SnapshotError(reason: "it has no novel details") }
        guard project.id() != nil else { throw SnapshotError(reason: "its novel has no id") }

        let raw = file["collections"]
        if let raw, !raw.isNull, raw.objectValue == nil {
            throw SnapshotError(reason: "its records are not grouped by kind")
        }
        var collections: [(String, [JSONObject])] = []
        var unreadable: [String] = []
        for (name, value) in raw?.objectValue ?? JSONObject() {
            guard let list = value.arrayValue else { throw SnapshotError(reason: "its \(name) are not a list") }
            let readable = list.compactMap { r -> JSONObject? in
                guard let o = r.objectValue, o.strOrNull("id") != nil else { return nil }
                return o
            }
            if readable.count < list.count {
                let n = list.count - readable.count
                unreadable.append("\(n) \(n == 1 ? "record" : "records") in \(name)")
            }
            var seen = Set<String>()
            for r in readable {
                let id = r.str("id")
                if !seen.insert(id).inserted { throw SnapshotError(reason: "two records in \(name) share the id \(id)") }
            }
            collections.append((name, readable))
        }
        if !unreadable.isEmpty {
            throw SnapshotError(
                reason: "\(unreadable.joined(separator: ", ")) cannot be read (no id, or not a record)")
        }
        var extra = JSONObject()
        for (k, v) in file where !knownTopLevel.contains(k) { extra[k] = v }
        let s = NovelSnapshot(
            project: project, collections: collections, exportedAt: file.num("exportedAt") ?? 0, extra: extra)
        return applySnapshotUpgrades(s, createId: createId)
    }

    public static func parse(_ text: String) throws -> NovelSnapshot {
        let json: JSON
        do { json = try JSON.parse(text) } catch { throw SnapshotError(reason: "it is not valid JSON") }
        return try fromJSON(json)
    }
}

/// Upgrades applied to every snapshot on the way in. Each is safe on data already in shape and none drops anything.
public func applySnapshotUpgrades(_ s: NovelSnapshot, createId: () -> String = newId) -> NovelSnapshot {
    upgradeBlueprints(upgradeChapterStatus(s), createId: createId)
}

private func upgradeChapterStatus(_ s: NovelSnapshot) -> NovelSnapshot {
    func inShape(_ r: JSONObject) -> Bool { !r.contains("publication") && nodeStatusOf(r["status"]) != nil }
    let rows = s.rows("chapters")
    if rows.allSatisfy(inShape) { return s }
    return s.withRows(
        "chapters",
        rows.map { r in
            if inShape(r) { return r }
            var out = r.removing("publication")
            out["status"] = .string(upgradeNodeStatus(r["status"], publication: r["publication"]))
            return out
        })
}

private func upgradeBlueprints(_ s: NovelSnapshot, createId: () -> String) -> NovelSnapshot {
    let rows = s.rows("systems")
    if rows.isEmpty { return s }
    let upgraded = rows.map { upgradeBlueprintShape($0, createId: createId) }
    return upgraded == rows ? s : s.withRows("systems", upgraded)
}
