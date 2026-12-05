import Testing
@testable import ScriptorCore

func novelFile(id: String = "n1", collections: JSON = [:], extra: [(String, JSON)] = []) -> JSON {
    var o = JSONObject(extra)
    o["format"] = .string(snapshotFormat)
    o["version"] = 4
    o["project"] = ["id": .string(id), "title": "T"]
    o["collections"] = collections
    return .object(o)
}

@Test func unknownCollectionsFieldsAndTopLevelKeysSurvive() throws {
    let file = novelFile(
        collections: ["chapters": [["id": "c1", "status": "idea", "mystery": [1, 2]]], "fromTheFuture": [["id": "x"]]],
        extra: [("app", "next")])
    let s = try NovelSnapshot.fromJSON(file)
    #expect(s.unknownCollections == ["fromTheFuture"])
    let back = try NovelSnapshot.fromJSON(s.toJSON())
    #expect(back.toJSON().stringify() == s.toJSON().stringify())
    #expect(s.toJSON().objectValue?.str("app") == "next")
    #expect(s.rows("chapters")[0]["mystery"] == [1, 2])
}

@Test(arguments: [
    (JSON.string("x"), "it is not a JSON object"),
    (["format": "other", "version": 4], "it is not a novel file"),
    (["format": .string(snapshotFormat)], "it does not say which version of the format it uses"),
    (["format": .string(snapshotFormat), "version": 5, "project": ["id": "a"]],
     "it was made by a newer version of the app (format 5; Scriptor reads up to 4)"),
    (["format": .string(snapshotFormat), "version": 4], "it has no novel details"),
    (["format": .string(snapshotFormat), "version": 4, "project": ["id": " "]], "its novel has no id"),
    (["format": .string(snapshotFormat), "version": 4, "project": ["id": "a"], "collections": [1]],
     "its records are not grouped by kind"),
    (["format": .string(snapshotFormat), "version": 4, "project": ["id": "a"], "collections": ["chapters": [["id": "1"], ["id": "1"]]]],
     "two records in chapters share the id 1"),
    (["format": .string(snapshotFormat), "version": 4, "project": ["id": "a"], "collections": ["chapters": [["x": 1], 2]]],
     "2 records in chapters cannot be read (no id, or not a record)"),
] as [(JSON, String)])
func unreadableFilesAreRefusedWithAReason(_ file: JSON, _ reason: String) {
    #expect(throws: SnapshotError(reason: reason)) { try NovelSnapshot.fromJSON(file) }
}

@Test func oldChapterStatusesAreUpgraded() throws {
    let s = try NovelSnapshot.fromJSON(
        novelFile(collections: ["chapters": [
            ["id": "a", "status": "editing"], ["id": "b", "status": "draft", "publication": "published"],
            ["id": "c", "status": "final"],
        ]]))
    #expect(s.rows("chapters").map { $0.str("status") } == ["revising", "published", "final"])
    #expect(!s.rows("chapters")[1].contains("publication"))
}

@Test func blueprintRanksByNameGetIds() {
    let ids = counterIds()
    let out = upgradeBlueprintShape(
        ["ranks": ["Iron", ["name": "Gold", "glow": true]], "items": [["name": "Slash", "rank": "Silver"]],
         "matrices": [["rows": ["Iron"], "columns": ["Str"], "cells": ["Iron|Str": "5", "odd": 3]]]],
        createId: ids)
    #expect(out.list("ranks").map { $0.objectValue!.str("name") } == ["Iron", "Gold", "Silver"])
    #expect(out.list("ranks")[1].objectValue?["glow"] == true)
    let silver = out.list("ranks")[2].objectValue!.str("id")
    #expect(out.list("items")[0].objectValue?.str("rankId") == silver)
    #expect(out.list("items")[0].objectValue?.contains("rank") == false)
    let m = out.list("matrices")[0].objectValue!
    let cellKey = m.list("rows")[0].objectValue!.str("id") + "|" + m.list("columns")[0].objectValue!.str("id")
    #expect(m.map("cells")?[cellKey] == "5")
    #expect(m.map("cells")?["odd"] == 3)
    // Safe to run twice.
    #expect(upgradeBlueprintShape(out, createId: ids) == out)
}

@Test func copiesShareNoIdsAndKeepChapterText() throws {
    let s = try NovelSnapshot.fromJSON(
        novelFile(collections: [
            "chapters": [["id": "c1", "status": "idea", "parentId": nil, "content": ["type": "text", "text": "c1 stays"]]],
            "loreEntries": [["id": "e1", "ref": "entry:c1", "lines": "c1\ne1"]],
        ]))
    let copy = copyNovel(s, title: "Copy", now: 5)
    let newC1 = copy.rows("chapters")[0].str("id")
    #expect(newC1 != "c1")
    #expect(copy.rows("chapters")[0].map("content")?.str("text") == "c1 stays")
    #expect(copy.rows("loreEntries")[0].str("ref") == "entry:\(newC1)")
    #expect(copy.project.str("title") == "Copy")
    #expect(copy.rows("loreEntries")[0].str("projectId") == copy.projectId)
}

@Test func sampleNovelLoadsAndIsMarked() throws {
    let s = try sampleNovel(try sampleNovelFile(), now: 1)
    #expect(s.project.str("title") == sampleNovelTitle)
    #expect(s.project[sampleMarker] == true)
    #expect(s.rows("chapters").count >= 15)
}
