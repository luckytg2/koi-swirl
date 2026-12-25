import AVFoundation
import WatchKit

/// Sounds and taps on the wrist. The sounds are real recordings, the same ones as in the phone game.
final class Feedback {
    var sounds = true
    private var players: [String: AVAudioPlayer] = [:]

    init() {
        // Quiet when the watch is in Silent Mode, and it does not stop your own music.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
        for name in (0...10).map({ "note\($0)" }) + ["bell", "gong", "splash", "pop"] {
            guard let url = Bundle.main.url(forResource: name, withExtension: "wav"),
                  let player = try? AVAudioPlayer(contentsOf: url) else { continue }
            player.prepareToPlay()
            players[name] = player
        }
    }

    func wake() { if sounds { try? AVAudioSession.sharedInstance().setActive(true) } }
    func sleep() { try? AVAudioSession.sharedInstance().setActive(false) }

    func react(to event: Pond.Event) {
        switch event {
        case .leap: break
        case .hop(let note, let smooth):
            play("note\(note)", 0.9)
            if smooth { tap(.click) }
        case .lotus: play("pop", 0.6); tap(.click)
        case .bubble: play("bell", 0.5); tap(.success)
        case .gold: play("bell", 0.7); tap(.success)
        case .dragon: play("gong", 0.8); tap(.notification)
        case .saved: play("pop", 0.8); tap(.retry)
        case .miss: play("splash", 0.8); tap(.failure)
        }
    }

    private func tap(_ kind: WKHapticType) { WKInterfaceDevice.current().play(kind) }
    private func play(_ name: String, _ volume: Float) {
        guard sounds, let player = players[name] else { return }
        player.volume = volume
        player.currentTime = 0
        player.play()
    }
}
