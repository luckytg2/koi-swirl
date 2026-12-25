import SwiftUI
import UIKit
import WebKit

/// Shows the game, which lies complete inside the app (folder "Web"): nothing is loaded from the internet.
struct GameScreen: UIViewRepresentable {
    let host: GameHost
    func makeUIView(context: Context) -> WKWebView { host.view }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

/// Runs the game and gives it what only an app can do: a saved game in the app's own storage, taps from the
/// Taptic Engine, and a pause when the app goes to the background. The other side is Web/js/apple.js.
@MainActor
final class GameHost: NSObject, ObservableObject {
    private(set) lazy var view = makeView()
    private var active = true
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)

    private static let scheme = "koi"
    private static let start = URL(string: "koi://game/index.html")!

    private func makeView() -> WKWebView {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(GameFiles(), forURLScheme: Self.scheme)
        setup.allowsInlineMediaPlayback = true
        setup.mediaTypesRequiringUserActionForPlayback = []
        setup.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "koi")
        // Only an iPhone has a Taptic Engine. On an iPad the game then leaves out its Vibration switch.
        let taps = UIDevice.current.userInterfaceIdiom == .phone
        setup.userContentController.addUserScript(WKUserScript(source: "window.koiHasTaps = \(taps)", injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let view = WKWebView(frame: .zero, configuration: setup)
        view.navigationDelegate = self
        view.isOpaque = false
        view.backgroundColor = UIColor(named: "Pond")
        view.scrollView.backgroundColor = UIColor(named: "Pond")
        view.scrollView.isScrollEnabled = false
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.allowsLinkPreview = false
        #if DEBUG
        view.isInspectable = true
        #endif
        view.load(URLRequest(url: Self.start))
        return view
    }

    func setActive(_ now: Bool) {
        guard now != active else { return }
        active = now
        tellGame()
    }
    private func tellGame() { view.evaluateJavaScript("window.koiSetActive && koiSetActive(\(active))") }

    // MARK: The saved game

    private static let saveFile = URL.applicationSupportDirectory.appending(path: "koi-swirl-save.json")

    /// An empty text means that there is no saved game yet. An error means that there is one but it cannot be read;
    /// the game then plays on without saving, so that it never writes over your progress.
    private func load() throws -> String {
        guard FileManager.default.fileExists(atPath: Self.saveFile.path) else { return "" }
        return try String(contentsOf: Self.saveFile, encoding: .utf8)
    }
    private func store(_ text: String) throws {
        try FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        try Data(text.utf8).write(to: Self.saveFile, options: .atomic)
    }

    private func tap(_ milliseconds: Double) {
        let engine = milliseconds < 12 ? light : milliseconds < 30 ? medium : heavy
        engine.impactOccurred()
        engine.prepare()
    }
}

extension GameHost: WKScriptMessageHandlerWithReply {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard let ask = message.body as? [String: Any], let what = ask["do"] as? String else { return replyHandler(nil, "unknown message") }
        do {
            switch what {
            case "load": replyHandler(try load(), nil)
            case "save":
                guard let text = ask["data"] as? String else { return replyHandler(nil, "nothing to save") }
                try store(text)
                replyHandler(true, nil)
            case "tap":
                tap(ask["ms"] as? Double ?? 10)
                replyHandler(true, nil)
            default: replyHandler(nil, "unknown message")
            }
        } catch { replyHandler(nil, error.localizedDescription) }
    }
}

extension GameHost: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == Self.scheme ? .allow : .cancel)
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        tellGame()
        #if DEBUG                                         // lets a test in the simulator press buttons in the game
        if let script = ProcessInfo.processInfo.environment["KOI_SCRIPT"] {
            webView.evaluateJavaScript(script) { result, error in
                print("KOI_SCRIPT", result ?? "", error?.localizedDescription ?? "")
            }
        }
        #endif
    }
    /// iOS may stop the game to free memory while the app is in the background. Start it again from the saved game.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.load(URLRequest(url: Self.start)) }
}

/// Hands the files in the app's "Web" folder to the game.
private final class GameFiles: NSObject, WKURLSchemeHandler {
    private let folder = Bundle.main.bundleURL.appending(path: "Web").standardizedFileURL
    private let kinds = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
                         "mp3": "audio/mpeg", "woff2": "font/woff2", "txt": "text/plain; charset=utf-8"]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        let file = folder.appending(path: url.path).standardizedFileURL
        guard file.path.hasPrefix(folder.path + "/"), let data = try? Data(contentsOf: file),
              let reply = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                "Content-Type": kinds[file.pathExtension] ?? "application/octet-stream", "Content-Length": String(data.count), "Cache-Control": "no-store"])
        else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        task.didReceive(reply)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
