import Foundation
import Combine

/* The rules of the watch game. Nothing in this file draws or makes a sound:
   it only says what happened, through `onEvent`.
   Sizes are in "pond units": the pond is 300 units wide on every watch. */

struct Point { var x = 0.0, y = 0.0 }

func mix(_ a: Double, _ b: Double, _ t: Double) -> Double { a + (b - a) * t }
func limit(_ v: Double, _ low: Double, _ high: Double) -> Double { max(low, min(high, v)) }

/// Numbers that are safe to tweak.
enum Tune {
    static let width = 300.0
    static let speed = 128.0, speedMax = 188.0       // how fast the koi circles
    static let flight = 2.1                          // how much faster it swims between pads
    static let ring = 58.0, ringMin = 47.0           // circle size
    static let catchExtra = 12.0                     // how forgiving a catch is
    static let gap = 158.0, gapMax = 182.0           // distance between pads
    static let hardestAt = 60.0                      // hops until full difficulty
    static let timerFrom = 8                         // hops before pads begin to sink
    static let seasonLength = 12                     // hops in each season
    static let maxSwim = 350.0                       // how far the koi swims before it is lost
    static let pearls = 16, dragonTime = 7.0         // dragon power needed, and seconds it lasts
    static let bodyGap = 4.6, bodyLength = 26
}

enum PadKind { case lily, ice, turtle, gold }

struct Pad: Identifiable {
    let id: Int, row: Int, kind: PadKind, season: Int
    var x: Double, y: Double
    let homeX: Double, homeY: Double
    let ring: Double, turn: Double
    var time = Double.infinity, left = Double.infinity   // seconds the pad stays up once the koi is on it
    var sink = 0.0, bob = 0.0
    var flower = false
    var lotus: Point?, bubble: Point?
}

struct Ripple { var x, y, size: Double; var age = 0.0; var gold = false }
struct Word { var x, y: Double; var text: String; var age = 0.0 }

final class Pond: ObservableObject {
    enum Mode { case title, play, hold, over }
    enum Event { case hop(note: Int, smooth: Bool), lotus, bubble, gold, dragon, saved, miss, leap }

    static let seasons = ["Spring", "Summer dusk", "Rainy season", "Autumn", "Winter night"]
    // The tune the hops play, as steps on an eleven-note scale. It is the same tune as on the phone.
    static let tune = [7, 8, 9, 8, 7, 6, 5, 6, 7, 8, 9, 10, 9, 8, 7, 8, 9, 8, 7, 6, 5, 6, 7, 5, 4, 5, 6, 7, 8, 7, 6, 5]

    @Published private(set) var mode = Mode.title
    @Published private(set) var score = 0
    /// True a moment after a miss, so that a last tap does not start a new swim by accident.
    @Published private(set) var canRestart = false
    private(set) var time = 0.0, camera = 0.0
    private(set) var pads: [Pad] = [], ripples: [Ripple] = [], words: [Word] = []
    private(set) var row = 0, hops = 0, lotus = 0, combo = 0, pearls = 0
    private(set) var dragon = 0.0, shield = false, fade = 1.0
    private(set) var body: [Point] = []
    private(set) var flying = false

    var onEvent: (Event) -> Void = { _ in }
    var random: () -> Double = { Double.random(in: 0..<1) }

    private var current = 0                          // id of the pad the koi is on, or has just left
    private var koi = Point(), dx = 0.0, dy = 0.0    // place, and speed while swimming (heading while circling)
    private var angle = 2.4, radius = 0.0, radiusSpeed = 0.0, pace = 0.0, side = 1.0, swum = 0.0
    private var nextID = 1, nextRow = 0, lastGold = 0, lastBubble = 0, last = Point()
    private var note = 0, overFor = 0.0

    init() { reset() }

    var season: Int { row / Tune.seasonLength % Self.seasons.count }
    var dragonShare: Double { dragon > 0 ? dragon / Tune.dragonTime : Double(pearls) / Double(Tune.pearls) }

    // MARK: Start, pause and tap

    func start() { reset(); mode = .play }
    func showTitle() { reset(); mode = .title }
    func pause() { if mode == .play { mode = .hold } }
    func resume() { if mode == .hold { mode = .play } }

    func tap() {
        guard mode == .play, !flying else { return }
        leap()
    }

    private func reset() {
        pads = []; ripples = []; words = []
        score = 0; row = 0; hops = 0; lotus = 0; combo = 0; pearls = 0; dragon = 0; shield = false; fade = 1
        nextRow = 0; lastGold = 0; lastBubble = 0; last = Point(); note = 0; camera = 0; overFor = 0; canRestart = false
        flying = false; angle = 2.4; radiusSpeed = 0; side = 1; swum = 0
        fill()
        current = pads[0].id; radius = pads[0].ring; pace = speed
        circle(pads[0])
        straighten()
    }

    // MARK: Building the pond

    private func hardness(_ row: Int) -> Double { limit(Double(row) / Tune.hardestAt, 0, 1) }
    private var speed: Double { mix(Tune.speed, Tune.speedMax, hardness(row)) }

    private func fill() { while nextRow < row + 6 { addRow() } }

    private func addRow() {
        let n = nextRow, hard = hardness(n), season = n / Tune.seasonLength % Self.seasons.count
        nextRow += 1
        func pad(_ x: Double, _ y: Double, _ kind: PadKind) -> Pad {
            defer { nextID += 1 }
            var p = Pad(id: nextID, row: n, kind: kind, season: season, x: x, y: y, homeX: x, homeY: y,
                        ring: mix(Tune.ring, Tune.ringMin, hard) - (kind == .gold ? 4 : 0), turn: random() * .pi * 2)
            if n >= Tune.timerFrom { p.time = mix(7.5, 3.8, hard); p.left = p.time }
            return p
        }
        guard n > 0 else { pads.append(pad(0, 0, .lily)); return }

        let distance = mix(Tune.gap, Tune.gapMax, hard) + random() * 10
        let lean = n == 1 ? 0.3 : (random() * 2 - 1) * 0.8
        var x = last.x + sin(lean) * distance
        if abs(x) > 78 { x = last.x - sin(lean) * distance }
        x = limit(x, -78, 78)
        let step = x - last.x, y = last.y - (distance * distance - step * step).squareRoot()
        let kind: PadKind = season >= 2 && random() < 0.25 ? .turtle : season == 4 ? .ice : .lily
        var next = pad(x, y, kind)
        if kind == .lily { next.flower = random() < 0.4 }

        // Things in the water on the way to this pad.
        let from = last, across = Point(x: -(y - from.y) / distance, y: step / distance)
        func onTheWay(_ t: Double, _ off: Double) -> Point {
            Point(x: mix(from.x, x, t) + across.x * off, y: mix(from.y, y, t) + across.y * off)
        }
        let hand = random() < 0.5 ? -1.0 : 1.0
        if n > 2, random() < 0.45 { next.lotus = onTheWay(0.55, hand * random() * 22) }
        if n > 8, n - lastBubble > 12, random() < 0.3 { next.bubble = onTheWay(0.42, -hand * 24); lastBubble = n }
        if n > 5, n - lastGold > 5, abs(x) > 35, random() < 0.5 {        // a golden pad on the far side
            pads.append(pad(x > 0 ? -92 : 92, y + random() * 24 - 12, .gold))
            lastGold = n
        }
        pads.append(next)
        last = Point(x: x, y: y)
    }

    // MARK: Time

    /// Move the pond on. Time is cut into small steps so that the koi never jumps past a pad.
    func advance(_ seconds: Double) {
        guard mode != .hold else { return }
        var left = min(seconds, 0.1)
        while left > 0 {
            let dt = min(left, 1.0 / 120)
            step(dt)
            left -= dt
        }
    }

    private func step(_ dt: Double) {
        time += dt
        for i in pads.indices {
            if pads[i].kind == .turtle {
                let a = time * 0.7 + pads[i].turn
                pads[i].x = pads[i].homeX + cos(a) * 16
                pads[i].y = pads[i].homeY + sin(a) * 16
            }
            let gone = pads[i].id == current ? flying : pads[i].row <= row
            if gone { pads[i].sink = min(1, pads[i].sink + dt * 1.5) }
            pads[i].bob -= pads[i].bob * min(1, dt * 7)
        }
        if mode == .play, dragon > 0 {
            dragon = max(0, dragon - dt)
            if dragon == 0 { pearls = 0 }
        }

        if flying { swim(dt) } else if let i = index(current) { orbit(i, dt) }
        if mode == .over { fade = max(0, fade - dt * 1.6); overFor += dt; if overFor > 0.8, !canRestart { canRestart = true } }
        if mode == .play { collect() }

        // The body follows the head.
        body[0] = koi
        for i in 1..<body.count {
            let x = body[i].x - body[i - 1].x, y = body[i].y - body[i - 1].y, d = max(0.001, hypot(x, y))
            body[i] = Point(x: body[i - 1].x + x / d * Tune.bodyGap, y: body[i - 1].y + y / d * Tune.bodyGap)
        }
        for i in ripples.indices { ripples[i].age += dt }
        for i in words.indices { words[i].age += dt }
        ripples.removeAll { $0.age > 0.9 }
        words.removeAll { $0.age > 1.2 }
        if let i = index(current) { camera += (pads[i].y - camera) * min(1, dt * 4.5) }
        pads.removeAll { $0.sink >= 1 && $0.row < row }
    }

    private func index(_ id: Int) -> Int? { pads.firstIndex { $0.id == id } }
    private func ahead(_ p: Pad) -> Bool { p.row > row && p.sink == 0 }

    private func circle(_ p: Pad) {
        koi = Point(x: p.x + cos(angle) * radius, y: p.y + sin(angle) * radius)
        dx = -sin(angle) * side; dy = cos(angle) * side
    }
    private func straighten() {
        body = (0..<Tune.bodyLength).map { Point(x: koi.x - dx * Double($0) * Tune.bodyGap, y: koi.y - dy * Double($0) * Tune.bodyGap) }
    }

    private func orbit(_ i: Int, _ dt: Double) {
        // Ease from the angle of arrival into a tidy circle.
        radiusSpeed += (-81 * (radius - pads[i].ring) - 18 * radiusSpeed) * dt
        radius += radiusSpeed * dt
        pace += (speed - pace) * min(1, dt * 9)
        angle += side * pace / max(18, pads[i].ring) * dt
        circle(pads[i])
        if mode == .play, dragon <= 0, pads[i].left < .infinity {
            pads[i].left -= dt
            if pads[i].left <= 0 { leap() }                  // the pad sinks and lets go
        }
    }

    private func leap() {
        let v = speed * Tune.flight * (dragon > 0 ? 1.2 : 1)
        dx *= v; dy *= v
        flying = true; swum = 0
        ripples.append(Ripple(x: koi.x, y: koi.y, size: 22))
        onEvent(.leap)
    }

    private func swim(_ dt: Double) {
        if dragon > 0, let p = nextPad() {                   // a dragon steers itself to the next pad
            let v = hypot(dx, dy), now = atan2(dy, dx)
            var turn = atan2(p.y - koi.y, p.x - koi.x) - now
            turn = atan2(sin(turn), cos(turn))
            let to = now + limit(turn, -8 * dt, 8 * dt)
            dx = cos(to) * v; dy = sin(to) * v; swum = 0
        }
        koi.x += dx * dt; koi.y += dy * dt
        swum += hypot(dx, dy) * dt
        guard mode == .play else { return }
        for i in pads.indices where ahead(pads[i]) {
            let d = hypot(koi.x - pads[i].x, koi.y - pads[i].y)
            if d < pads[i].ring + Tune.catchExtra { land(i, d); return }
        }
        if swum > Tune.maxSwim { miss() }
    }

    private func nextPad() -> Pad? {
        pads.filter { ahead($0) && $0.kind != .gold }.min { $0.row < $1.row }
    }

    // MARK: What happens

    private func land(_ i: Int, _ distance: Double) {
        let p = pads[i], rx = (koi.x - p.x) / distance, ry = (koi.y - p.y) / distance
        let cross = rx * dy - ry * dx, smooth = abs(cross) / hypot(dx, dy) > 0.8
        let skipped = p.row - row - 1
        side = cross < 0 ? -1 : 1
        pace = abs(cross); radiusSpeed = dx * rx + dy * ry
        angle = atan2(ry, rx); radius = distance; flying = false
        circle(p)                                            // at once, or a tap in this very moment would leap at double speed
        combo = smooth ? combo + 1 : 0
        let bonus = min(combo, 3)
        add(1 + skipped + bonus + (p.kind == .gold ? 5 : 0))
        hops += 1
        if dragon <= 0 { pearls = min(Tune.pearls, pearls + (smooth ? 2 : 1) + (p.kind == .gold ? 4 : 0)) }
        if p.kind == .gold { lotus += 3; say("Golden pad!", p.x, p.y - 30); onEvent(.gold) }
        else if skipped > 0 { say("Long swim!", p.x, p.y - 30) }
        else if smooth { say("Smooth! +\(bonus)", p.x, p.y) }
        ripples.append(Ripple(x: p.x, y: p.y, size: p.ring + 26, gold: smooth))
        let before = season
        arrive(i)
        if season != before { say(Self.seasons[season], 0, p.y + 66) }
        onEvent(.hop(note: Self.tune[note % Self.tune.count], smooth: smooth))
        note += 1
        if pearls >= Tune.pearls, dragon <= 0 {
            dragon = Tune.dragonTime
            say("Dragon! Tap fast", 0, p.y + 66)
            ripples.append(Ripple(x: koi.x, y: koi.y, size: 130, gold: true))
            onEvent(.dragon)
        }
    }

    private func arrive(_ i: Int) {
        current = pads[i].id; row = pads[i].row; pads[i].bob = 1
        fill()
    }

    private func add(_ points: Int) { score += points * (dragon > 0 ? 2 : 1) }
    private func say(_ text: String, _ x: Double, _ y: Double) {
        var y = y
        for w in words where abs(w.y - y) < 26 && w.age < 0.4 { y = w.y + 28 }     // keep two messages apart
        words.append(Word(x: x, y: y, text: text))
    }

    private func collect() {
        for i in pads.indices where ahead(pads[i]) {
            if let f = pads[i].lotus, hypot(koi.x - f.x, koi.y - f.y) < 28 {
                pads[i].lotus = nil
                lotus += 1; add(2)
                if dragon <= 0 { pearls = min(Tune.pearls, pearls + 1) }
                ripples.append(Ripple(x: f.x, y: f.y, size: 34))
                onEvent(.lotus)
            }
            if let b = pads[i].bubble, hypot(koi.x - b.x, koi.y - b.y) < 30 {
                pads[i].bubble = nil
                shield = true
                say("Bubble!", b.x, b.y - 20)
                onEvent(.bubble)
            }
        }
    }

    private func miss() {
        if shield, let p = nextPad(), let i = index(p.id) {   // the bubble carries the koi to the next pad
            shield = false; combo = 0; flying = false
            angle = atan2(koi.y - p.y, koi.x - p.x); radius = p.ring; radiusSpeed = 0; pace = speed
            arrive(i)
            circle(pads[i]); straighten()
            say("Saved!", koi.x, koi.y - 30)
            onEvent(.saved)
            return
        }
        lotus += score / 10
        mode = .over; overFor = 0; dragon = 0
        ripples.append(Ripple(x: koi.x, y: koi.y, size: 70))
        onEvent(.miss)
    }

    /// Would the koi reach a pad if it left now? Used for the aiming dots and by the automatic player in the tests.
    func wouldCatch() -> Double? {
        guard !flying else { return nil }
        for p in pads where ahead(p) {
            let x = p.x - koi.x, y = p.y - koi.y, along = x * dx + y * dy
            if along > 0, along < Tune.maxSwim, abs(x * dy - y * dx) < p.ring + Tune.catchExtra { return along }
        }
        return nil
    }
    var head: Point { koi }
    var heading: Point { Point(x: dx, y: dy) }
}
