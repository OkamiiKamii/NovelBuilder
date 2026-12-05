// Copies of a novel that share nothing with it: a new id for the novel and every record, every reference rewritten.
// A port of ../scriptor_app/src/domain/snapshot/copy.ts.

/// Version history: kept in backups, left out of duplicates.
public let historyCollections: Set<String> = ["chapterRevisions", "characterHistory"]

/// A novel's setup, for starting a new novel from it: how it is organised, never its story.
public let setupCollections: Set<String> = [
    "loreSchemas", "relationSettings", "storyCalendars", "progressCategories", "systems",
]

// Separators inside composite references: `<systemId>/<itemId>`, `entry:<id>`, `<rowId>|<columnId>`, one id per line.
private func isSeparator(_ u: Unicode.Scalar) -> Bool { u == ":" || u == "/" || u == "|" || u == "\n" }

/// Replaces every id in `ids` wherever it appears: as a whole value, a list item, a key, and part of a composite
/// reference. The text of chapters (ProseMirror `text` nodes) is left exactly as written.
public func substituteIds(_ value: JSON, _ ids: [String: String]) -> JSON {
    func one(_ s: String) -> String {
        if let whole = ids[s] { return whole }
        guard s.unicodeScalars.contains(where: isSeparator) else { return s }
        var out = ""
        var part = String.UnicodeScalarView()
        func flush() {
            let p = String(part)
            out += ids[p] ?? p
            part = String.UnicodeScalarView()
        }
        for u in s.unicodeScalars {
            if isSeparator(u) {
                flush()
                out.unicodeScalars.append(u)
            } else {
                part.append(u)
            }
        }
        flush()
        return out
    }
    func walk(_ v: JSON) -> JSON {
        switch v {
        case .string(let s): return .string(one(s))
        case .array(let a): return .array(a.map(walk))
        case .object(let o):
            let proseText = o["type"]?.stringValue == "text"
            var out = JSONObject()
            for (k, inner) in o { out[one(k)] = proseText && k == "text" ? inner : walk(inner) }
            return .object(out)
        default: return v
        }
    }
    return walk(value)
}

/// A fresh id for every record (and the novel), keeping their order: new ids sort as the old ones did.
public func freshIds(_ source: NovelSnapshot, createId: () -> String = newId) -> [String: String] {
    var old = Set<String>()
    for c in source.collections { for r in c.rows { if let id = r.strOrNull("id") { old.insert(id) } } }
    let sortedOld = old.sorted(by: jsLess)
    let fresh = sortedOld.map { _ in createId() }.sorted(by: jsLess)
    var map: [String: String] = [:]
    for (i, id) in sortedOld.enumerated() { map[id] = fresh[i] }
    map[source.projectId] = createId()
    return map
}

/// A copy that shares nothing with the source: `title`, unpinned, not archived, new dates; unknown fields come along.
/// The long-retired single `genre` is dropped.
public func copyNovel(
    _ source: NovelSnapshot, title: String, now: Double, include: ((String) -> Bool)? = nil,
    createId: () -> String = newId
) -> NovelSnapshot {
    let kept = source.collections.filter { include?($0.name) ?? true }
    let map = freshIds(source.withCollections(kept), createId: createId)
    let newProjectId = map[source.projectId]!
    var project = substituteIds(.object(source.project.removing("genre")), map).objectValue!
    let collections = kept.map { c in
        (c.name, c.rows.map { r -> JSONObject in
            var o = substituteIds(.object(r), map).objectValue!
            o["projectId"] = .string(newProjectId)
            return o
        })
    }
    project["id"] = .string(newProjectId)
    project["title"] = .string(title)
    project["pinned"] = false
    project["archived"] = false
    project["createdAt"] = .number(now)
    project["updatedAt"] = .number(now)
    project["lastOpenedAt"] = .null
    return NovelSnapshot(project: project, collections: collections, extra: source.extra)
}

/// A duplicate: everything but version history.
public func duplicateNovel(_ source: NovelSnapshot, title: String, now: Double, createId: () -> String = newId)
    -> NovelSnapshot
{
    copyNovel(source, title: title, now: now, include: { !historyCollections.contains($0) }, createId: createId)
}
