import SwiftUI

@main
struct KoiSwirlApp: App {
    @StateObject private var host = GameHost()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            GameScreen(host: host)
                .ignoresSafeArea()
                .background(Color("Pond").ignoresSafeArea())
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                // Pause for calls, Control Center and the app switcher.
                .onChange(of: phase) { _, now in host.setActive(now == .active) }
        }
    }
}
