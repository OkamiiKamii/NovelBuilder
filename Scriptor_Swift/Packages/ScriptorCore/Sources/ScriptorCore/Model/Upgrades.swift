import Foundation

// Upgrades applied to every novel on the way in. Ports of ../scriptor_app/src/domain/records/nodeStatus.ts,
// blueprintShape.ts and src/domain/ids.ts.

// MARK: - Ids

/// A new permanent id for a record: a lowercase UUID v4, as the Android app makes them.
/// STABLE ID RULE: an id is assigned once and never changed or reused.
public func newId() -> String { UUID().uuidString.lowercased() }

// MARK: - Chapter status

public let nodeStatuses: [(key: String, label: String)] = [
    ("idea", "Idea"), ("planned", "Planned"), ("drafting", "Drafting"), ("draft-complete", "Draft Complete"),
    ("revising", "Revising"), ("final", "Final"), ("published", "Published"),
]

public func nodeStatusOf(_ value: JSON?) -> String? {
    guard let s = value?.stringValue else { return nil }
    return nodeStatuses.first { $0.key == s }?.key
}

/// Maps the original app's two-field scheme (a progress plus a planned/written/published tag) onto one pipeline.
public func upgradeNodeStatus(_ status: JSON?, publication: JSON? = nil) -> String {
    if publication?.stringValue == "published" { return "published" }
    if let known = nodeStatusOf(status) { return known }
    switch status?.stringValue {
    case "outlining": return "planned"
    case "editing": return "revising"
    case "complete": return "final"
    default: return "idea"
    }
}

// MARK: - Blueprint shape

/// NAMES ARE NOT LINKS: brings a system blueprint from the earlier shape (ranks and table rows/columns linked by name)
/// to the one linked by id. Changes nothing else and drops nothing. Safe to run twice.
public func upgradeBlueprintShape(_ content: JSONObject, createId: () -> String = newId) -> JSONObject {
    func named(_ value: JSON?) -> [JSONObject] {
        var seen = Set<String>()
        var out: [JSONObject] = []
        for x in value?.arrayValue ?? [] {
            let name = jsTrim(x.stringValue ?? x.objectValue?.str("name") ?? "")
            if name.isEmpty { continue }
            var id = x.stringValue != nil ? "" : (x.objectValue?.str("id") ?? "")
            if id.isEmpty || seen.contains(id) { id = createId() }
            seen.insert(id)
            var o = x.objectValue ?? JSONObject()
            o["id"] = .string(id)
            o["name"] = .string(name)
            out.append(o)
        }
        return out
    }

    var ranks = named(content["ranks"])
    var rankByName: [String: String] = [:]
    for r in ranks where rankByName[r.str("name")] == nil { rankByName[r.str("name")] = r.str("id") }
    // Later ranks with the same name win, as a JavaScript Map built from the list does.
    for r in ranks { rankByName[r.str("name")] = r.str("id") }
    var rankIds = Set(ranks.map { $0.str("id") })

    let items: [JSON] = content.list("items").map { raw in
        guard var item = raw.objectValue else { return raw }
        let rank = item["rank"]
        item["rank"] = nil
        if let current = item.strOrNull("rankId"), rankIds.contains(current) { return .object(item) }
        let label = jsTrim(rank?.stringValue ?? "")
        if label.isEmpty {
            item["rankId"] = .null
            return .object(item)
        }
        if rankByName[label] == nil {
            let added: JSONObject = ["id": .string(createId()), "name": .string(label)]
            ranks.append(added)
            rankByName[label] = added.str("id")
            rankIds.insert(added.str("id"))
        }
        item["rankId"] = .string(rankByName[label]!)
        return .object(item)
    }

    let matrices: [JSON] = content.list("matrices").map { raw in
        guard var m = raw.objectValue else { return raw }
        let rows = named(m["rows"])
        let columns = named(m["columns"])
        let rowIds = Set(rows.map { $0.str("id") })
        let columnIds = Set(columns.map { $0.str("id") })
        var cells = JSONObject()
        for (key, value) in m.map("cells") ?? JSONObject() {
            guard value.stringValue != nil else {
                cells[key] = value
                continue
            }
            let scalars = Array(key.unicodeScalars)
            let bar = scalars.firstIndex(of: "|")
            let a = bar.map { String(String.UnicodeScalarView(scalars[..<$0])) } ?? ""
            let b = String(String.UnicodeScalarView(scalars[((bar ?? -1) + 1)...]))
            if rowIds.contains(a) && columnIds.contains(b) {
                cells[key] = value
                continue
            }
            func rest(_ r: JSONObject) -> String? {
                let prefix = Array((r.str("name") + "|").unicodeScalars)
                guard scalars.starts(with: prefix) else { return nil }
                return String(String.UnicodeScalarView(scalars[prefix.count...]))
            }
            let row = rows.first { r in
                guard let tail = rest(r) else { return false }
                return columns.contains { $0.str("name") == tail }
            }
            let column = row.flatMap { r in columns.first { $0.str("name") == rest(r) } }
            if let row, let column {
                cells[row.str("id") + "|" + column.str("id")] = value
            } else {
                cells[key] = value
            }
        }
        m["rows"] = .array(rows.map(JSON.object))
        m["columns"] = .array(columns.map(JSON.object))
        m["cells"] = .object(cells)
        return .object(m)
    }

    var out = content
    out["ranks"] = .array(ranks.map(JSON.object))
    out["items"] = .array(items)
    out["matrices"] = .array(matrices)
    return out
}
