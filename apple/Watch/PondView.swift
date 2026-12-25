import SwiftUI

extension Color {
    init(hex: UInt32, _ opacity: Double = 1) {
        self.init(.sRGB, red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255, opacity: opacity)
    }
}

/// The koi you can collect. They look the same as on the phone.
struct Koi: Identifiable {
    struct Spot { let at, off, size: Double; let color: UInt32; init(_ a: Double, _ o: Double, _ s: Double, _ c: UInt32) { at = a; off = o; size = s; color = c } }
    let id, name: String, price: Int, base, fin: UInt32
    var shine: UInt32 = 0xffffff, spots: [Spot] = [], glow: UInt32?

    private static let red: UInt32 = 0xe8431a, ink: UInt32 = 0x1d1b22, cream: UInt32 = 0xfff8ec
    static let all = [
        Koi(id: "kohaku", name: "Kohaku", price: 0, base: cream, fin: 0xffd9c2, spots: [Spot(1, 3, 7, red), Spot(4, -3, 9, red), Spot(5, 4, 7, red), Spot(8, 0, 7, red), Spot(10, -2, 4.5, red)]),
        Koi(id: "ogon", name: "Ogon", price: 40, base: 0xffc93c, fin: 0xffe9a6, shine: 0xfff3c4),
        Koi(id: "tancho", name: "Tancho", price: 70, base: 0xffffff, fin: 0xf1f4f8, spots: [Spot(1, 0, 6.2, 0xe3262c)]),
        Koi(id: "asagi", name: "Asagi", price: 110, base: 0x7d9ec4, fin: 0xe8603a, spots: [Spot(0, 6.5, 4.5, 0xe8603a), Spot(0, -6.5, 4.5, 0xe8603a)]),
        Koi(id: "utsuri", name: "Utsuri", price: 160, base: 0xf6f6f2, fin: 0x55525c, spots: [Spot(0.5, -4, 5, ink), Spot(3, 4, 8, ink), Spot(6, -4, 8, ink), Spot(9, 3, 6, ink), Spot(11.5, 0, 4, ink)]),
        Koi(id: "showa", name: "Showa", price: 220, base: cream, fin: 0x3a3640, spots: [Spot(1, 3, 7, red), Spot(5, -2, 9, red), Spot(9, 1, 6, red), Spot(2.5, -5, 6, ink), Spot(7, 5, 7, ink), Spot(0, 4, 3.6, ink), Spot(11, -1, 4, ink)]),
        Koi(id: "ginrin", name: "Ginrin", price: 300, base: 0xeef3f7, fin: 0xffffff, spots: [Spot(4, 0, 8, 0xf6a23c), Spot(8, 2, 5, 0xf6a23c)]),
        Koi(id: "moon", name: "Moon koi", price: 400, base: 0xdff3ff, fin: 0xbfe6ff, spots: [Spot(3, -2, 7, 0x8fc9f2), Spot(7, 3, 6, 0x8fc9f2)], glow: 0x9fdcff),
    ]
}

private struct Look { let water, deep: UInt32, leaf: [UInt32] }
private let looks = [
    Look(water: 0x4fb7ab, deep: 0x0a5a66, leaf: [0x2f8f45, 0x57b84f, 0x86d667]),
    Look(water: 0xb47c8a, deep: 0x3c2358, leaf: [0x1f7d3f, 0x3fa548, 0x6fc95a]),
    Look(water: 0x5f8a8f, deep: 0x17404c, leaf: [0x1f7a5a, 0x35a377, 0x62c796]),
    Look(water: 0x8b9070, deep: 0x2c372b, leaf: [0x8a7a22, 0xc2a531, 0xe3c956]),
    Look(water: 0x4a64a6, deep: 0x0b1338, leaf: [0x3b7f6a, 0x5ea78e, 0x8fcab3]),
]

// MARK: Shapes

private func disc(_ x: Double, _ y: Double, _ r: Double) -> Path { Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)) }

private struct Joint { var x, y, a: Double }
/// The points that follow the head, with a swimming wiggle added.
private func spine(_ body: [Point], _ count: Int, _ time: Double, _ wag: Double) -> [Joint] {
    (0..<count).map { i in
        let p = body[i], q = body[max(0, i - 1)], s = body[min(count - 1, i + 1)], n = Double(i)
        let a = atan2(q.y - s.y, q.x - s.x), w = sin(time * 13 - n * 0.62) * n * n * wag
        return Joint(x: p.x - sin(a) * w, y: p.y + cos(a) * w, a: a)
    }
}
private func skin(_ pts: [Joint], _ girth: (Int) -> Double) -> Path {
    func side(_ i: Int, _ k: Double) -> CGPoint { CGPoint(x: pts[i].x - sin(pts[i].a) * girth(i) * k, y: pts[i].y + cos(pts[i].a) * girth(i) * k) }
    let h = pts[0], nose = girth(0) * 2.4
    var path = Path()
    path.move(to: side(0, 1))
    path.addQuadCurve(to: side(0, -1), control: CGPoint(x: h.x + cos(h.a) * nose, y: h.y + sin(h.a) * nose))
    for i in 1..<pts.count { path.addLine(to: side(i, -1)) }
    for i in stride(from: pts.count - 1, to: 0, by: -1) { path.addLine(to: side(i, 1)) }
    path.closeSubpath()
    return path
}
private func fin(_ p: Joint, _ angle: Double, _ length: Double, _ wide: Double) -> Path {
    var path = Path()
    path.move(to: .zero)
    path.addQuadCurve(to: CGPoint(x: length, y: -wide * 0.25), control: CGPoint(x: length * 0.55, y: -wide))
    path.addQuadCurve(to: .zero, control: CGPoint(x: length * 0.8, y: wide * 0.75))
    return path.applying(CGAffineTransform(translationX: p.x, y: p.y).rotated(by: p.a + angle))
}

private let koiGirth = [5, 8, 9.6, 10.2, 10, 9.4, 8.4, 7.2, 6, 4.8, 3.8, 3, 2.4]

private func drawKoi(_ g: GraphicsContext, _ body: [Point], _ koi: Koi, _ time: Double) {
    let pts = spine(body, 13, time, 0.045), h = pts[0], flap = sin(time * 9) * 0.16, sway = sin(time * 13 - 8) * 0.28
    if let glow = koi.glow {
        g.fill(disc(pts[5].x, pts[5].y, 42), with: .radialGradient(Gradient(colors: [Color(hex: glow, 0.6), Color(hex: glow, 0)]), center: CGPoint(x: pts[5].x, y: pts[5].y), startRadius: 4, endRadius: 42))
    }
    var fins = Path()
    for k in [1.0, -1.0] {
        fins.addPath(fin(pts[3], (2.05 + flap) * k, 27, 11 * k))
        fins.addPath(fin(pts[8], 2.4 * k, 14, 6 * k))
        fins.addPath(fin(pts[12], .pi + 0.42 * k + sway, 31, 10 * k))
    }
    g.fill(fins, with: .color(Color(hex: koi.fin, 0.85)))
    let outline = skin(pts) { koiGirth[$0] }
    g.fill(outline, with: .color(Color(hex: koi.base)))
    var inside = g
    inside.clip(to: outline)
    for s in koi.spots {
        let i = Int(s.at), a = pts[i], b = pts[min(12, i + 1)], f = s.at - Double(i)
        inside.fill(disc(mix(a.x, b.x, f) - sin(a.a) * s.off, mix(a.y, b.y, f) + cos(a.a) * s.off, s.size), with: .color(Color(hex: s.color)))
    }
    var back = Path()
    back.addLines(pts[1..<8].map { CGPoint(x: $0.x, y: $0.y) })
    g.stroke(back, with: .color(Color(hex: koi.shine, 0.4)), style: StrokeStyle(lineWidth: 3, lineCap: .round))
    g.stroke(outline, with: .color(Color(hex: 0x280f0a, 0.35)), lineWidth: 1.2)
    for k in [-1.0, 1.0] {
        g.fill(disc(h.x + cos(h.a) * 1.5 - sin(h.a) * 5.4 * k, h.y + sin(h.a) * 1.5 + cos(h.a) * 5.4 * k, 2.1), with: .color(Color(hex: 0x17110f)))
    }
}

private func drawDragon(_ g: GraphicsContext, _ body: [Point], _ time: Double) {
    let n = body.count, pts = spine(body, n, time, 0.018), h = pts[0]
    let girth: (Int) -> Double = { $0 < 3 ? 8 + Double($0) * 1.3 : mix(10, 2, pow(Double($0 - 3) / Double(n - 4), 1.2)) }
    for i in stride(from: 0, to: n, by: 8) {
        g.fill(disc(pts[i].x, pts[i].y, 40), with: .radialGradient(Gradient(colors: [Color(hex: 0xffd65a, 0.4), Color(hex: 0xffd65a, 0)]), center: CGPoint(x: pts[i].x, y: pts[i].y), startRadius: 2, endRadius: 40))
    }
    var legs = Path(), mane = Path(), crest = Path(), horns = Path()
    for k in [-1.0, 1.0] {
        for i in [7, 17] { legs.addPath(fin(pts[i], (2.2 + sin(time * 10 + Double(i)) * 0.3) * k, 17, 6 * k)) }
        for a in [2.2, 2.6, 3.0] { mane.addPath(fin(pts[1], a * k, 19, 5 * k)) }
        let x = h.x - sin(h.a) * 5 * k, y = h.y + cos(h.a) * 5 * k
        horns.move(to: CGPoint(x: x, y: y))
        horns.addQuadCurve(to: CGPoint(x: x - cos(h.a - 0.9 * k) * 19, y: y - sin(h.a - 0.9 * k) * 19), control: CGPoint(x: x - cos(h.a - 0.5 * k) * 10, y: y - sin(h.a - 0.5 * k) * 10))
    }
    for k in [-0.5, 0, 0.5] { mane.addPath(fin(pts[n - 1], .pi + k + sin(time * 12) * 0.2, 24 - abs(k) * 12, 5)) }
    g.fill(legs, with: .color(Color(hex: 0xe9982a)))
    let outline = skin(pts, girth)
    g.fill(outline, with: .color(Color(hex: 0xffcf4a)))
    g.stroke(outline, with: .color(Color(hex: 0x783c00, 0.5)), lineWidth: 1.2)
    for i in stride(from: 2, to: n - 3, by: 2) {
        let p = pts[i], s = mix(4.6, 1.8, Double(i) / Double(n))
        crest.move(to: CGPoint(x: p.x + cos(p.a) * s, y: p.y + sin(p.a) * s))
        crest.addLine(to: CGPoint(x: p.x - cos(p.a) * s * 1.6 - sin(p.a) * s * 0.8, y: p.y - sin(p.a) * s * 1.6 + cos(p.a) * s * 0.8))
        crest.addLine(to: CGPoint(x: p.x - cos(p.a) * s * 1.6 + sin(p.a) * s * 0.8, y: p.y - sin(p.a) * s * 1.6 - cos(p.a) * s * 0.8))
        crest.closeSubpath()
    }
    g.fill(crest, with: .color(Color(hex: 0xe2401c)))
    g.fill(mane, with: .color(Color(hex: 0xff8a3a)))
    g.stroke(horns, with: .color(Color(hex: 0xfff1c2)), style: StrokeStyle(lineWidth: 2.6, lineCap: .round))
    for k in [-1.0, 1.0] {
        let x = h.x + cos(h.a) * 4 - sin(h.a) * 5.6 * k, y = h.y + sin(h.a) * 4 + cos(h.a) * 5.6 * k
        g.fill(disc(x, y, 2.8), with: .color(.white))
        g.fill(disc(x, y, 1.6), with: .color(Color(hex: 0xb3160c)))
    }
}

private func drawLotus(_ g: GraphicsContext, _ x: Double, _ y: Double, _ r: Double, gold: Bool = false) {
    let tones: [UInt32] = gold ? [0xffb62e, 0xffd75a, 0xfff1b8] : [0xf27aa8, 0xffa9c8, 0xffdbe8]
    for (layer, (count, share)) in [(8, 1.0), (7, 0.74), (5, 0.48)].enumerated() {
        var petals = Path()
        let long = r * share
        for i in 0..<count {
            var petal = Path()
            petal.move(to: .zero)
            petal.addQuadCurve(to: CGPoint(x: long, y: 0), control: CGPoint(x: long * 0.55, y: -r * 0.36))
            petal.addQuadCurve(to: .zero, control: CGPoint(x: long * 0.55, y: r * 0.36))
            petals.addPath(petal.applying(CGAffineTransform(translationX: x, y: y).rotated(by: Double(i) / Double(count) * .pi * 2 + Double(layer) * 0.4)))
        }
        g.fill(petals, with: .color(Color(hex: tones[layer])))
    }
    g.fill(disc(x, y, r * 0.2), with: .color(Color(hex: 0xffd34d)))
}

private func drawPad(_ base: GraphicsContext, _ p: Pad, _ time: Double) {
    let r = (p.ring - 18) * (1 - p.sink * 0.35) * (1 + 0.09 * p.bob)
    var g = base
    g.opacity = 1 - p.sink
    g.fill(disc(p.x + 7, p.y + 12, r), with: .color(Color(hex: 0x04202c, 0.3)))
    g.translateBy(x: p.x, y: p.y)
    g.rotate(by: .radians(p.kind == .turtle ? time * 0.7 + p.turn + .pi : p.turn + sin(time * 0.7 + p.turn) * 0.07))
    switch p.kind {
    case .ice:
        var floe = Path()
        floe.addLines((0..<7).map { i in
            let a = Double(i) / 7 * .pi * 2, rr = r * (0.88 + 0.18 * sin(Double(p.id) * 3.3 + Double(i) * 2.1))
            return CGPoint(x: cos(a) * rr, y: sin(a) * rr)
        })
        floe.closeSubpath()
        g.fill(floe, with: .color(Color(hex: 0xd9effa)))
        g.stroke(floe, with: .color(.white), lineWidth: 3)
        var crack = Path()
        crack.addLines([CGPoint(x: -r * 0.5, y: -r * 0.2), CGPoint(x: 0, y: r * 0.1), CGPoint(x: r * 0.45, y: -r * 0.25)])
        g.stroke(crack, with: .color(Color(hex: 0x78aacd, 0.8)), lineWidth: 1.6)
    case .turtle:
        func oval(_ x: Double, _ y: Double, _ w: Double, _ h: Double) -> Path { Path(ellipseIn: CGRect(x: (x - w) * r, y: (y - h) * r, width: w * 2 * r, height: h * 2 * r)) }
        let paddle = sin(time * 5) * 0.06
        for k in [-1.0, 1.0] {
            g.fill(oval(0.72 * k, -0.5 + paddle, 0.3, 0.2), with: .color(Color(hex: 0x7fae4e)))
            g.fill(oval(0.68 * k, 0.58 - paddle, 0.24, 0.17), with: .color(Color(hex: 0x7fae4e)))
        }
        g.fill(oval(0, -0.98, 0.23, 0.28), with: .color(Color(hex: 0x7fae4e)))
        g.fill(oval(0, 0, 0.8, 0.9), with: .color(Color(hex: 0x3d6b33)))
        g.fill(oval(0, 0, 0.67, 0.77), with: .color(Color(hex: 0x5a8f3e)))
        g.stroke(oval(0, 0, 0.34, 0.38), with: .color(Color(hex: 0x204018, 0.7)), lineWidth: 2)
        g.fill(disc(-r * 0.11, -r * 1.08, 2), with: .color(.black))
        g.fill(disc(r * 0.11, -r * 1.08, 2), with: .color(.black))
    case .lily, .gold:
        let leaf: [UInt32] = p.kind == .gold ? [0xb98a16, 0xe7bb35, 0xffe27a] : looks[p.season].leaf
        var shape = Path()
        shape.move(to: CGPoint(x: r * 0.12, y: 0))
        shape.addArc(center: .zero, radius: r, startAngle: .radians(0.2), endAngle: .radians(.pi * 2 - 0.2), clockwise: false)
        shape.closeSubpath()
        g.fill(shape, with: .color(Color(hex: leaf[0])))
        var inside = g
        inside.clip(to: shape)
        inside.fill(disc(-r * 0.1, -r * 0.1, r * 0.87), with: .color(Color(hex: leaf[1])))
        inside.fill(disc(-r * 0.25, -r * 0.28, r * 0.5), with: .color(Color(hex: leaf[2])))
        var veins = Path()
        for i in 1..<8 {
            let a = 0.2 + Double(i) * (.pi * 2 - 0.4) / 8
            veins.move(to: .zero); veins.addLine(to: CGPoint(x: cos(a) * r, y: sin(a) * r))
        }
        inside.stroke(veins, with: .color(Color(hex: leaf[0], 0.6)), lineWidth: 1.8)
        if p.kind == .gold { drawLotus(g, 0, 0, r * 0.62, gold: true) } else if p.flower { drawLotus(g, -r * 0.3, r * 0.1, r * 0.42) }
    }
}

// MARK: The whole pond

struct PondView: View {
    let pond: Pond, koi: Koi, now: Date                  // `now` makes the picture new on every tick of the clock

    var body: some View {
        Canvas { g, size in draw(g, size) }
    }

    private func draw(_ screen: GraphicsContext, _ size: CGSize) {
        let look = looks[pond.season], time = pond.time, scale = size.width / Tune.width
        screen.fill(Path(CGRect(origin: .zero, size: size)), with: .linearGradient(Gradient(colors: [Color(hex: look.water), Color(hex: look.deep)]), startPoint: .zero, endPoint: CGPoint(x: size.width * 0.3, y: size.height)))

        var g = screen
        g.scaleBy(x: scale, y: scale)
        let high = size.height / scale, top = pond.camera - high * 0.7
        g.translateBy(x: Tune.width / 2, y: -top)
        let seen: (Double) -> Bool = { $0 > top - 90 && $0 < top + high + 90 }

        // Light on the water.
        var light = Path()
        for i in Int((top / 34).rounded(.down))...Int(((top + high) / 34).rounded(.up)) {
            let y = Double(i) * 34, x = (Double((i % 7 + 7) % 7) - 3) * 48 + sin(time * 0.5 + Double(i)) * 16
            light.move(to: CGPoint(x: x - 17, y: y))
            light.addQuadCurve(to: CGPoint(x: x + 17, y: y), control: CGPoint(x: x, y: y + sin(time * 1.3 + Double(i) * 1.7) * 9))
        }
        g.stroke(light, with: .color(.white.opacity(0.16)), style: StrokeStyle(lineWidth: 2.4, lineCap: .round))

        if !pond.flying || pond.dragon <= 0 || pond.mode != .play { koiInWater(g, time) }
        for r in pond.ripples {
            let t = r.age / 0.9
            g.stroke(disc(r.x, r.y, r.size * (0.35 + 0.65 * t.squareRoot())), with: .color((r.gold ? Color(hex: 0xffe27a) : .white).opacity((1 - t) * 0.6)), lineWidth: 3 * (1 - t) + 0.5)
        }
        for p in pond.pads where seen(p.y) {
            if p.row > pond.row, p.sink == 0 {
                let next = p.row == pond.row + 1, tone = p.kind == .gold ? Color(hex: 0xffe27a, 0.9) : .white.opacity(next ? 0.8 : 0.3)
                g.stroke(disc(p.x, p.y, p.ring), with: .color(tone), style: StrokeStyle(lineWidth: 2.6, dash: [12, 11], dashPhase: -time * 22))
            }
            drawPad(g, p, time)
            if p.row == pond.row, !pond.flying, p.time < .infinity, pond.dragon <= 0 {      // how long this pad stays up
                let share = max(0, p.left / p.time)
                var ring = Path()
                ring.addArc(center: CGPoint(x: p.x, y: p.y), radius: p.ring - 13, startAngle: .degrees(-90), endAngle: .degrees(-90 + 360 * share), clockwise: false)
                g.stroke(ring, with: .color(Color(hex: share < 0.3 ? 0xff8a5c : 0xffe27a)), style: StrokeStyle(lineWidth: 5, lineCap: .round))
            }
            guard p.row > pond.row, p.sink == 0 else { continue }
            if let f = p.lotus { drawLotus(g, f.x, f.y + sin(time * 2) * 2, 15) }
            if let b = p.bubble { bubble(g, b.x, b.y + sin(time * 2) * 2, 14) }
        }
        if pond.flying, pond.dragon > 0, pond.mode == .play { koiInWater(g, time) }          // a dragon leaps over the pads
        aim(g)
        if pond.shield, pond.mode == .play { bubble(g, pond.head.x, pond.head.y, 30) }
        for w in pond.words {
            let t = w.age / 1.2
            var text = g
            text.opacity = min(1, (1 - t) * 3)
            text.addFilter(.shadow(color: Color(hex: 0x08303a), radius: 2))
            text.draw(Text(w.text).font(.system(size: 23, weight: .heavy, design: .rounded)).foregroundColor(Color(hex: 0xffe99a)), at: CGPoint(x: limit(w.x, -70, 70), y: w.y - t * 24))
        }
    }

    private func koiInWater(_ base: GraphicsContext, _ time: Double) {
        guard pond.fade > 0 else { return }
        var g = base
        g.opacity = pond.fade
        let shadow = pond.body.prefix(11).map { CGPoint(x: $0.x + 6, y: $0.y + 10) }
        var path = Path(); path.addLines(Array(shadow))
        g.stroke(path, with: .color(Color(hex: 0x04202c, 0.28)), style: StrokeStyle(lineWidth: 15, lineCap: .round, lineJoin: .round))
        if pond.dragon > 0 { drawDragon(g, pond.body, time) } else { drawKoi(g, pond.body, koi, time) }
    }
    private func bubble(_ g: GraphicsContext, _ x: Double, _ y: Double, _ r: Double) {
        g.fill(disc(x, y, r), with: .color(Color(hex: 0xbff3ff, 0.25)))
        g.stroke(disc(x, y, r), with: .color(Color(hex: 0xe8fbff, 0.9)), lineWidth: 2.4)
        g.fill(disc(x - r * 0.35, y - r * 0.4, r * 0.16), with: .color(.white))
    }
    /// Dots that show where the koi would go. They are only there for the first few hops.
    private func aim(_ g: GraphicsContext) {
        guard pond.mode == .play, pond.row < 3, !pond.flying, pond.dragon <= 0 else { return }
        let hit = pond.wouldCatch(), reach = hit ?? 120
        var dots = Path()
        for d in stride(from: 24.0, to: reach, by: 17) { dots.addPath(disc(pond.head.x + pond.heading.x * d, pond.head.y + pond.heading.y * d, hit == nil ? 2.8 : 4.4)) }
        g.fill(dots, with: .color(hit == nil ? .white.opacity(0.5) : Color(hex: 0xffe27a)))
    }
}

/// One koi on its own, for the page where you choose.
struct KoiPortrait: View {
    let koi: Koi
    var body: some View {
        Canvas { screen, size in
            var g = screen
            let scale = min(size.width / 110, size.height / 60)
            g.translateBy(x: size.width / 2, y: size.height / 2)
            g.scaleBy(x: scale, y: scale)
            drawKoi(g, (0..<13).map { Point(x: 30 - Double($0) * 4.6, y: sin(Double($0) * 0.4) * 3) }, koi, 0.4)
        }
        .accessibilityHidden(true)
    }
}
