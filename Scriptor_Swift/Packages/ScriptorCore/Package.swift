// swift-tools-version: 6.0
import PackageDescription

// Pure Swift: Foundation only, plus SQLite. On Apple platforms SQLite is the system one (`import SQLite3`); on
// Windows and Linux, where Swift has none, the official SQLite source in Sources/CSQLite (public domain, sqlite.org,
// version 3.54.1) is compiled for the tests. The iPhone app never contains it.
let package = Package(
    name: "ScriptorCore",
    platforms: [.iOS(.v18), .macOS(.v15)],
    products: [.library(name: "ScriptorCore", targets: ["ScriptorCore"])],
    targets: [
        .target(
            name: "CSQLite",
            cSettings: [
                .define("SQLITE_DQS", to: "0"),
                .define("SQLITE_THREADSAFE", to: "1"),
                .define("SQLITE_OMIT_LOAD_EXTENSION"),
                .define("SQLITE_DEFAULT_FOREIGN_KEYS", to: "0"),
                .unsafeFlags(["-w"]),
            ]),
        .target(
            name: "ScriptorCore",
            dependencies: [.target(name: "CSQLite", condition: .when(platforms: [.windows, .linux]))],
            resources: [.copy("Resources/the-drowned-road.novel.json")]),
        .testTarget(name: "ScriptorCoreTests", dependencies: ["ScriptorCore"]),
    ]
)
