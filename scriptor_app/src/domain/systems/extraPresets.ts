// Presets written for Scriptor, kept out of systemPresets.ts (generated from the Flutter app, never edited by hand) so
// a regeneration cannot drop them. A screen offers `allSystemPresets`: the original's four, then these.

import { type JsonMap, deepFreeze, mapOrNull, str } from "../json";
import { type SystemPreset, systemPresets } from "./systemPresets";

/** A job, a level, and a skill for every level whose rank can boost a stat. Kept apart from `systemPresets`, which stays
 * the original's four (the Flutter port's golden output covers exactly those); a screen offers `allSystemPresets`. */
const levelingJobJson: JsonMap = deepFreeze({
  id: "leveling-job",
  name: "Leveling Job",
  description:
    "A job and a level that climbs. Powers gained each level go in Skills and can boost a stat by their rank: Super Strength at rank S multiplies Strength by 20.",
  content: {
    name: "The Job",
    preset: "leveling-job",
    description:
      "A job, a level, and a skill for every level. A skill's rank carries a power number that can boost a stat.",
    variables: [
      {
        id: "v-strength",
        name: "Strength",
        key: "strength",
        kind: "number",
        unit: "",
        base: 10,
        formula: "",
        options: [],
        note: "",
      },
      {
        id: "v-speed",
        name: "Speed",
        key: "speed",
        kind: "number",
        unit: "",
        base: 10,
        formula: "",
        options: [],
        note: "",
      },
      {
        id: "v-intelligence",
        name: "Intelligence",
        key: "intelligence",
        kind: "number",
        unit: "",
        base: 10,
        formula: "",
        options: [],
        note: "",
      },
      {
        id: "v-defense",
        name: "Defense",
        key: "defense",
        kind: "number",
        unit: "",
        base: 10,
        formula: "",
        options: [],
        note: "",
      },
      {
        id: "v-vitality",
        name: "Vitality",
        key: "vitality",
        kind: "number",
        unit: "",
        base: 10,
        formula: "",
        options: [],
        note: "",
      },
      {
        id: "v-health",
        name: "Health",
        key: "health",
        kind: "derived",
        unit: "HP",
        base: 0,
        formula: "vitality * 10",
        options: [],
        note: "",
      },
    ],
    tracks: [
      {
        id: "t-level",
        name: "Level",
        key: "level",
        kind: "levels",
        cap: 0,
        curve: "",
        curveUnit: "",
        points: 0,
        sources: [],
        stages: [],
      },
    ],
    ranks: [
      {
        id: "r-f",
        name: "F",
        power: 1.5,
      },
      {
        id: "r-e",
        name: "E",
        power: 2,
      },
      {
        id: "r-d",
        name: "D",
        power: 3,
      },
      {
        id: "r-c",
        name: "C",
        power: 5,
      },
      {
        id: "r-b",
        name: "B",
        power: 8,
      },
      {
        id: "r-a",
        name: "A",
        power: 12,
      },
      {
        id: "r-s",
        name: "S",
        power: 20,
      },
      {
        id: "r-ss",
        name: "SS",
        power: 35,
      },
      {
        id: "r-sss",
        name: "SSS",
        power: 60,
      },
    ],
    groups: [
      {
        id: "g-job",
        name: "Job",
        single: true,
      },
      {
        id: "g-skills",
        name: "Skills",
        single: false,
      },
    ],
    items: [],
    matrices: [],
  },
});

export const levelingJobPreset: SystemPreset = {
  id: str(levelingJobJson["id"]),
  name: str(levelingJobJson["name"]),
  description: str(levelingJobJson["description"]),
  content: mapOrNull(levelingJobJson["content"])!,
};

// Class Awakening: written by hand for Scriptor (not from the Flutter app). No stats: a Job, Side Jobs, Skills,
// Talents, Titles, and a Rank that is a ladder of named stages, like cultivation realms. It begins with five example
// ranks the writer renames, adds to, removes and reorders. Skills begin with levels on; Talents with them off.
const stage = (id: string, name: string) => ({ id, name, requires: "", note: "", grants: [] });
const classAwakeningJson: JsonMap = deepFreeze({
  id: "class-awakening",
  name: "Class Awakening",
  description: "Jobs, Side Jobs, Skills, Talents and Titles, with your own ladder of Ranks. No stats.",
  content: {
    name: "Class Awakening",
    preset: "class-awakening",
    description: "A character awakens to a Job. Their Rank climbs a ladder you name, like realms in cultivation.",
    variables: [],
    tracks: [
      {
        id: "t-rank",
        name: "Rank",
        key: "rank",
        kind: "stages",
        cap: 0,
        curve: "",
        curveUnit: "",
        points: 0,
        sources: [],
        stages: [
          stage("s-unawakened", "Unawakened"),
          stage("s-iron", "Iron Awakened"),
          stage("s-silver", "Silver Awakened"),
          stage("s-gold", "Gold Awakened"),
          stage("s-transcendent", "Transcendent"),
        ],
      },
    ],
    ranks: [],
    groups: [
      { id: "g-job", name: "Job", single: true },
      { id: "g-side-jobs", name: "Side Jobs", single: false },
      { id: "g-skills", name: "Skills", single: false, leveled: true },
      { id: "g-talents", name: "Talents", single: false },
      { id: "g-titles", name: "Titles", single: false },
    ],
    items: [],
    matrices: [],
  },
});

export const classAwakeningPreset: SystemPreset = {
  id: str(classAwakeningJson["id"]),
  name: str(classAwakeningJson["name"]),
  description: str(classAwakeningJson["description"]),
  content: mapOrNull(classAwakeningJson["content"])!,
};

/** Every preset to begin from: the original's four, the Leveling Job, then Class Awakening. */
export const allSystemPresets: readonly SystemPreset[] = [...systemPresets, levelingJobPreset, classAwakeningPreset];
