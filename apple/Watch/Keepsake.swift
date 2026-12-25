import Foundation

/// What the watch remembers between swims. It is kept on the watch and is separate from the phone's progress.
final class Keepsake: ObservableObject {
    private let store = UserDefaults.standard

    @Published private(set) var best: Int
    @Published private(set) var lotus: Int
    @Published private(set) var owned: Set<String>
    @Published private(set) var koiID: String
    @Published var sounds: Bool { didSet { store.set(sounds, forKey: "sounds") } }

    init() {
        best = store.integer(forKey: "best")
        lotus = store.integer(forKey: "lotus")
        owned = Set(store.stringArray(forKey: "owned") ?? []).union([Koi.all[0].id])
        koiID = store.string(forKey: "koi") ?? Koi.all[0].id
        sounds = store.object(forKey: "sounds") as? Bool ?? true
    }

    var koi: Koi { Koi.all.first { $0.id == koiID } ?? Koi.all[0] }

    /// Returns true if this was a new best score.
    func finish(score: Int, lotus earned: Int) -> Bool {
        lotus += earned
        store.set(lotus, forKey: "lotus")
        guard score > best else { return false }
        best = score
        store.set(best, forKey: "best")
        return true
    }

    /// Choose a koi, buying it first if it is not owned yet and there is enough lotus.
    func pick(_ koi: Koi) {
        if !owned.contains(koi.id) {
            guard lotus >= koi.price else { return }
            lotus -= koi.price
            owned.insert(koi.id)
            store.set(lotus, forKey: "lotus")
            store.set(owned.sorted(), forKey: "owned")
        }
        koiID = koi.id
        store.set(koiID, forKey: "koi")
    }
}
