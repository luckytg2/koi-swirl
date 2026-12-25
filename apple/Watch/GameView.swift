import SwiftUI

struct GameView: View {
    @ObservedObject var pond: Pond
    @ObservedObject var keep: Keepsake
    @Environment(\.scenePhase) private var phase
    @State private var feedback = Feedback()
    @State private var lastTick: Date?
    @State private var pressed = false
    @State private var choosing = false
    @State private var newBest = false

    var body: some View {
        ZStack {
            // The pond keeps moving behind the menus, and stands still when the watch is lowered.
            TimelineView(.animation(paused: phase != .active || choosing || pond.mode == .hold)) { clock in
                PondView(pond: pond, koi: keep.koi, now: clock.date)
                    .onChange(of: clock.date) { _, now in tick(now) }
            }
            .ignoresSafeArea()
            .contentShape(Rectangle())
            // React the moment the finger lands, not when it lifts: this game is about timing.
            .gesture(DragGesture(minimumDistance: 0)
                .onChanged { _ in if !pressed { pressed = true; pond.tap() } }
                .onEnded { _ in pressed = false })
            .accessibilityLabel("Koi pond")
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { pond.tap() }

            switch pond.mode {
            // The bar changes all the time while the koi is a dragon, so look at it a few times a second.
            case .play: TimelineView(.periodic(from: .now, by: 0.2)) { _ in scoreboard }
            case .title: title
            case .hold: paused
            case .over: results
            }
        }
        .sheet(isPresented: $choosing) { KoiPicker(keep: keep) }
        .onAppear {
            feedback.sounds = keep.sounds
            pond.onEvent = { event in
                feedback.react(to: event)
                if case .miss = event { newBest = keep.finish(score: pond.score, lotus: pond.lotus) }
            }
        }
        .onChange(of: keep.sounds) { _, on in feedback.sounds = on }
        .onChange(of: phase) { _, now in
            lastTick = nil; pressed = false
            if now == .active { feedback.wake() } else { pond.pause(); feedback.sleep() }
        }
    }

    private func tick(_ now: Date) {
        if let last = lastTick { pond.advance(max(0, now.timeIntervalSince(last))) }
        lastTick = now
        #if DEBUG
        Demo.play(pond)
        if Demo.mode == "koi", pond.time > 1.5 { choosing = true }
        #endif
    }
    private func start() { feedback.wake(); lastTick = nil; newBest = false; pond.start() }

    // MARK: What lies over the pond

    /// The score sits in the top left corner, on one line with the clock, so that it never covers the next pad.
    private var scoreboard: some View {
        GeometryReader { place in
            VStack(alignment: .leading, spacing: 3) {
                Text("\(pond.score)")
                    .font(.system(size: 25, weight: .heavy, design: .rounded)).monospacedDigit()
                    .frame(height: max(26, place.safeAreaInsets.top), alignment: .bottomLeading)
                Capsule().fill(.black.opacity(0.4)).frame(width: 52, height: 6)
                    .overlay(alignment: .leading) {
                        Capsule().fill(pond.dragon > 0 ? Color(hex: 0xffd34d) : Color(hex: 0x7fe3ff))
                            .frame(width: 52 * pond.dragonShare, height: 6)
                    }
                    .accessibilityHidden(true)
                Spacer()
                if pond.hops == 0 && !pond.flying {
                    Text("Tap when the dots turn gold").font(.system(size: 14, weight: .bold, design: .rounded))
                        .multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.bottom, 14)
                }
            }
            .padding(.horizontal, 14)
            .ignoresSafeArea()
        }
        .shadow(color: .black.opacity(0.6), radius: 2, y: 1)
        .allowsHitTesting(false)
    }

    private var title: some View {
        Board {
            Text("Koi Swirl").font(.system(size: 30, weight: .heavy, design: .rounded))
            Text(keep.best > 0 ? "Best \(keep.best)" : "Hop from pad to pad")
                .font(.system(size: 14, weight: .semibold, design: .rounded))
            BigButton("Play", action: start)
            HStack(spacing: 8) {
                SmallButton("fish.fill", "Choose a koi") { choosing = true }
                SmallButton(keep.sounds ? "speaker.wave.2.fill" : "speaker.slash.fill", keep.sounds ? "Turn sounds off" : "Turn sounds on") { keep.sounds.toggle() }
            }
        }
    }

    private var paused: some View {
        Board {
            Text("Paused").font(.system(size: 26, weight: .heavy, design: .rounded))
            Text("Score \(pond.score)").font(.system(size: 15, weight: .semibold, design: .rounded))
            BigButton("Resume") { feedback.wake(); lastTick = nil; pond.resume() }
        }
    }

    private var results: some View {
        // Wait a moment, so that a last tap at the pond does not press a button.
        Group {
            if pond.canRestart {
                Board {
                    Text(newBest ? "New best!" : "Score").font(.system(size: 16, weight: .semibold, design: .rounded))
                    Text("\(pond.score)").font(.system(size: 38, weight: .heavy, design: .rounded))
                    Text("+\(pond.lotus) lotus").font(.system(size: 14, weight: .semibold, design: .rounded))
                        .foregroundStyle(Color(hex: 0xffd9e6))
                    HStack(spacing: 8) {
                        BigButton("Again", action: start)
                        SmallButton("fish.fill", "Choose a koi") { choosing = true }
                    }
                }
            }
        }
    }
}

private struct Board<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        VStack(spacing: 6) { content }
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color(hex: 0x042838).opacity(0.45).ignoresSafeArea())
    }
}

struct BigButton: View {
    let text: String, action: () -> Void
    init(_ text: String, action: @escaping () -> Void) { self.text = text; self.action = action }
    var body: some View {
        Button(action: action) {
            Text(text).font(.system(size: 20, weight: .heavy, design: .rounded))
                .foregroundStyle(Color(hex: 0x4a1c05)).lineLimit(1).minimumScaleFactor(0.7)
                .frame(maxWidth: 130, minHeight: 44)
                .background(Capsule().fill(Color(hex: 0xffd34d)))
        }.buttonStyle(.plain)
    }
}
private struct SmallButton: View {
    let symbol: String, label: String, action: () -> Void
    init(_ symbol: String, _ label: String, action: @escaping () -> Void) { self.symbol = symbol; self.label = label; self.action = action }
    var body: some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 18, weight: .bold))
                .frame(width: 52, height: 42)
                .background(Capsule().fill(Color(hex: 0x0b4a5c)))
        }.buttonStyle(.plain).accessibilityLabel(label)
    }
}

/// Turn the Digital Crown to look through the koi.
struct KoiPicker: View {
    @ObservedObject var keep: Keepsake
    @State private var shown = ""

    var body: some View {
        TabView(selection: $shown) {
            ForEach(Koi.all) { koi in page(koi).tag(koi.id) }
        }
        .tabViewStyle(.verticalPage)
        .background(Color(hex: 0x063a48).ignoresSafeArea())
        .onAppear { shown = keep.koiID }
    }

    private func page(_ koi: Koi) -> some View {
        let owned = keep.owned.contains(koi.id), chosen = keep.koiID == koi.id
        return VStack(spacing: 4) {
            KoiPortrait(koi: koi).frame(maxHeight: 60)
            Text(koi.name).font(.system(size: 19, weight: .heavy, design: .rounded))
            Text("You have \(keep.lotus) lotus").font(.system(size: 12, weight: .semibold, design: .rounded)).opacity(0.85)
            if chosen {
                Text("Swimming now").font(.system(size: 15, weight: .bold, design: .rounded))
                    .foregroundStyle(Color(hex: 0xffd34d)).frame(minHeight: 44)
            } else {
                BigButton(owned ? "Choose" : "\(koi.price) lotus") { keep.pick(koi) }
                    .disabled(!owned && keep.lotus < koi.price)
                    .opacity(!owned && keep.lotus < koi.price ? 0.5 : 1)
            }
        }
    }
}

#if DEBUG
/// Lets the simulator play by itself, so that pictures of a real swim can be taken. Not in the finished app.
enum Demo {
    static let mode = ProcessInfo.processInfo.environment["KOI_DEMO"]
    private static var wait = 0
    static func play(_ pond: Pond) {
        guard mode == "play" || mode == "lose" else { return }
        if pond.mode == .title, pond.time > 1.5 { pond.start() }
        if mode == "lose", pond.hops > 2 { if pond.wouldCatch() == nil { pond.tap() } }
        else if pond.mode == .play, pond.wouldCatch() != nil { wait += 1; if wait > 3 { wait = 0; pond.tap() } }
    }
}
#endif
