// Checks the rules of the watch game with an automatic player. Run it on a Mac with:
//   swiftc Watch/Pond.swift tests/main.swift -o /tmp/pondtest && /tmp/pondtest
import Foundation

struct Dice { var state: UInt64
    mutating func next() -> Double { state = state &* 6364136223846793005 &+ 1442695040888963407; return Double(state >> 33) / Double(1 << 31) } }

/// Plays one swim. `error` is how far off, in seconds, the player's taps are.
func swim(seed: UInt64, error: Double, maxHops: Int) -> Pond {
    var dice = Dice(state: seed)
    let pond = Pond()
    pond.random = { dice.next() }
    pond.start()
    var wait: Double?
    var seconds = 0.0
    while pond.mode == .play, pond.hops < maxHops, seconds < 3000 {
        if let w = wait { if w <= 0 { pond.tap(); wait = nil } else { wait = w - 1.0 / 60 } }
        else if !pond.flying, pond.wouldCatch() != nil { wait = 0.09 + (dice.next() * 2 - 1) * error }
        pond.advance(1.0 / 60); seconds += 1.0 / 60
    }
    return pond
}

var failed = false
func check(_ name: String, _ ok: Bool, _ detail: String = "") { print(ok ? "ok  " : "FAIL", name, detail); if !ok { failed = true } }

let idle = Pond()
idle.start()
for _ in 0..<1200 { idle.advance(1.0 / 60) }
check("the first pad waits for a new player", idle.mode == .play && idle.hops == 0)
idle.pause(); let held = idle.time; idle.advance(1); idle.tap()
check("a paused pond stands still", idle.time == held && !idle.flying)
idle.resume(); check("and carries on", idle.mode == .play)

/// A perfect player: only ever leaves when the koi points at the middle of the next pad.
func perfect(seed: UInt64) -> Pond {
    var dice = Dice(state: seed)
    let pond = Pond()
    pond.random = { dice.next() }
    pond.start()
    for _ in 0..<60000 where pond.mode == .play && pond.hops < 200 {
        if !pond.flying, let p = pond.pads.filter({ $0.row > pond.row && $0.sink == 0 && $0.kind != .gold }).min(by: { $0.row < $1.row }) {
            let x = p.x - pond.head.x, y = p.y - pond.head.y
            if x * pond.heading.x + y * pond.heading.y > 0, abs(x * pond.heading.y - y * pond.heading.x) < 12 { pond.tap() }
        }
        pond.advance(1.0 / 120)
    }
    return pond
}
let ideal = (1...40).map { perfect(seed: UInt64($0)) }
check("every hop can be made", ideal.allSatisfy { $0.hops >= 200 }, "hops: \(ideal.map(\.hops).filter { $0 < 200 })")
let good = (1...40).map { swim(seed: UInt64($0), error: 0.02, maxHops: 150) }
check("a careful player gets far", good.map(\.hops).sorted()[20] >= 45, "middle: \(good.map(\.hops).sorted()[20]) hops")
check("dragons, lotus and seasons appear", good.contains { $0.lotus > 10 } && good.contains { $0.season > 2 })
for (name, error) in [("steady", 0.05), ("average", 0.1), ("shaky", 0.16)] {
    let runs = (1...40).map { swim(seed: UInt64($0 + 500), error: error, maxHops: 300) }
    print("    \(name) player: middle result \(runs.map(\.hops).sorted()[20]) hops, score \(runs.map(\.score).sorted()[20])")
}
let lost = good.first { $0.mode == .over } ?? swim(seed: 9, error: 0.5, maxHops: 10000)
check("a miss ends the swim", lost.mode == .over && !lost.canRestart)
for _ in 0..<70 { lost.advance(1.0 / 60) }
check("and offers a new one after a moment", lost.canRestart)
lost.start()
check("a new swim starts clean", lost.canRestart == false && lost.score == 0 && lost.hops == 0 && lost.mode == .play)
exit(failed ? 1 : 0)
