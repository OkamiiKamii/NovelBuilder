// swift-tools-version: 6.0
import PackageDescription

// Pure Swift: Foundation only (plus SQLite3 from phase 1). Builds and tests on Windows and macOS.
let package = Package(
    name: "ScriptorCore",
    platforms: [.iOS(.v18), .macOS(.v15)],
    products: [.library(name: "ScriptorCore", targets: ["ScriptorCore"])],
    targets: [
        .target(name: "ScriptorCore"),
        .testTarget(name: "ScriptorCoreTests", dependencies: ["ScriptorCore"]),
    ]
)
