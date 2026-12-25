import SwiftUI

@main
struct KoiSwirlWatchApp: App {
    @StateObject private var pond = Pond()
    @StateObject private var keep = Keepsake()

    var body: some Scene {
        WindowGroup {
            GameView(pond: pond, keep: keep)
        }
    }
}
