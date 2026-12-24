import AppKit
import WebKit
import Security
import UniformTypeIdentifiers
import UserNotifications

// A dedicated window and a local data file. Never serve the workspace over HTTP.
final class Workspace {
    let file: URL
    init() {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        file = support.appendingPathComponent("PredilAction/workspace.json")
    }
    func read() throws -> String? {
        guard FileManager.default.fileExists(atPath: file.path) else { return nil }
        return try String(contentsOf: file, encoding: .utf8)
    }
    // Keep the exact bytes being replaced, even if they are unreadable as a workspace.
    func backup(_ text: String) throws {
        let folder = file.deletingLastPathComponent().appendingPathComponent("Backups")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd HH.mm.ss.SSS"
        try Data(text.utf8).write(to: folder.appendingPathComponent("Workspace \(f.string(from: Date())).json"), options: .withoutOverwriting)
    }
    func save(_ text: String, replacing expected: String?) throws {
        guard try read() == expected else {
            throw NSError(domain: "Workspace", code: 1, userInfo: [NSLocalizedDescriptionKey:"Workspace changed on disk. Reopen the app before editing."])
        }
        let parent = file.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: parent, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        try Data(text.utf8).write(to: file, options: .atomic)
    }
}

// The GitHub token for the public record. It never enters the workspace file or its exports.
enum Token {
    private static let item: [CFString: Any] = [kSecClass: kSecClassGenericPassword,
        kSecAttrService: "local.predilaction.desktop.public-record", kSecAttrAccount: "github"]
    static func read() -> String? {
        var found: CFTypeRef?
        let query = item.merging([kSecReturnData: true]) { $1 }
        guard SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
    static func save(_ text: String) -> Bool {
        let removed = SecItemDelete(item as CFDictionary)
        guard removed == errSecSuccess || removed == errSecItemNotFound else { return false }
        if text.isEmpty { return true }
        let entry = item.merging([kSecValueData: Data(text.utf8), kSecAttrLabel: "PredilAction public record"]) { $1 }
        return SecItemAdd(entry as CFDictionary, nil) == errSecSuccess
    }
}

@MainActor
final class Desktop: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
    let store = Workspace()
    let index = Bundle.main.resourceURL!.appendingPathComponent("web/index.html")
    var window: NSWindow!
    var web: WKWebView!
    var lastRead: String?
    var canSave = false
    private let reminders = Reminders()
    private var destination: (String,Int,Int)?
    private var ready = false

    func applicationDidFinishLaunching(_ note: Notification) {
        reminders.open = { [weak self] kind, index, due in
            guard let self else {return}
            self.destination = (kind,index,due)
            self.window.deminiaturize(nil)
            self.window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps:true)
            self.followNotification()
        }
        menus()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addUserScript(WKUserScript(source: "window.predilDesktop=true", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1300, height: 850),
                          styleMask: [.titled,.closable,.miniaturizable,.resizable], backing: .buffered, defer: false)
        window.title = "PredilAction"
        window.minSize = NSSize(width: 680, height: 500)
        window.isReleasedWhenClosed = false
        window.contentView = web
        if let screen = NSScreen.main {
            let area = screen.visibleFrame
            window.setContentSize(NSSize(width:min(1360,area.width-48),height:min(920,area.height-68)))
        }
        window.center()
        window.setFrameAutosaveName("PredilWorkspace")
        web.loadFileURL(index, allowingReadAccessTo:index.deletingLastPathComponent())
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationDidBecomeActive(_ notification: Notification) {
        reminders.refresh()
    }
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        reminders.shouldQuit()
    }
    @objc func notificationSettings() {
        window.makeKeyAndOrderFront(nil)
        reminders.preferences(for:window)
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        ready = false
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        followNotification()
    }
    private func followNotification() {
        guard ready, let (kind,index,due) = destination else {return}
        if web.url?.query != nil {
            ready = false
            web.loadFileURL(self.index, allowingReadAccessTo:self.index.deletingLastPathComponent())
            return
        }
        destination = nil
        web.callAsyncJavaScript("openReminder(kind,index,due)", arguments:["kind":kind,"index":index,"due":due],
                                in:nil,in:.page,completionHandler:nil)
    }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        window.makeKeyAndOrderFront(nil)
        return true
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // Setup links for the public record open in the default browser.
        if action.navigationType == .linkActivated, let url = action.request.url, url.scheme == "https",
           let host = url.host, host == "github.com" || host.hasSuffix(".github.io") {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        guard let url = action.request.url, url.isFileURL, url.standardizedFileURL.path == index.standardizedFileURL.path,
              action.targetFrame?.isMainFrame == true else { decisionHandler(.cancel); return }
        decisionHandler(.allow)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // The synchronous WebKit prompt delegate acknowledges an atomic write before
    // the UI reports success, even if the user quits immediately afterwards.
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        guard frame.isMainFrame, let url = frame.request.url, url.isFileURL,
              url.standardizedFileURL.path == index.standardizedFileURL.path, url.query == nil else {
            completionHandler(nil); return
        }
        do {
            switch prompt {
            case "predil.read":
                canSave = false
                lastRead = try store.read()
                canSave = true
                if let lastRead { reminders.update(lastRead) }
                completionHandler(lastRead ?? "")
            case "predil.save" where canSave:
                guard let text = defaultText, !text.isEmpty else { completionHandler(nil); return }
                try store.save(text, replacing: lastRead)
                lastRead = text
                reminders.update(text)
                completionHandler("saved")
            case "predil.backup" where canSave:
                if let lastRead { try store.backup(lastRead) }
                completionHandler("saved")
            case "predil.notifications":
                completionHandler("")
                notificationSettings()
            case "predil.export":
                completionHandler("")
                if let text = defaultText { export(text) }
            case "predil.exportPage":
                completionHandler("")
                if let text = defaultText { export(text, name: "index.html", type: .html) }
            case "predil.token.read":
                completionHandler(Token.read() ?? "")
            case "predil.token.save":
                completionHandler(Token.save(defaultText ?? "") ? "saved" : nil)
            default: completionHandler(nil)
            }
        } catch {
            completionHandler(nil)
            let alert = NSAlert(error: error)
            alert.beginSheetModal(for: window)
        }
    }

    // WebKit asks for a file only after the user chooses to restore or import.
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json, .commaSeparatedText]
        panel.allowsMultipleSelection = false
        panel.message = "Choose an exported file"
        panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.urls : nil) }
    }

    func export(_ text: String, name: String = "PredilAction.json", type: UTType = .json) {
        let panel = NSSavePanel()
        panel.allowedContentTypes = [type]
        panel.nameFieldStringValue = name
        panel.beginSheetModal(for:window) { result in
            guard result == .OK, let url = panel.url else { return }
            do { try Data(text.utf8).write(to:url,options:.atomic) }
            catch { NSAlert(error:error).runModal() }
        }
    }
    @objc func addTask() {
        window.makeKeyAndOrderFront(nil)
        web.evaluateJavaScript("if(page===2)navigate(0); if(!$('quick').value)setMode(0); $('quick').focus()")
    }
    @objc func search() {
        window.makeKeyAndOrderFront(nil)
        web.evaluateJavaScript("openSearch()")
    }
    @objc func exportWorkspace() {
        web.evaluateJavaScript("if(!demo)exportData()")
    }
    func menus() {
        let bar = NSMenu()
        func menu(_ title: String) -> NSMenu {
            let item = NSMenuItem()
            let m = NSMenu(title:title)
            bar.addItem(item)
            item.submenu = m
            return m
        }
        let app = menu("PredilAction")
        app.addItem(withTitle:"About PredilAction",action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)),keyEquivalent:"")
        app.addItem(withTitle:"Notifications…",action:#selector(notificationSettings),keyEquivalent:",").target = self
        app.addItem(.separator())
        app.addItem(withTitle:"Hide PredilAction",action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        app.addItem(withTitle:"Quit PredilAction",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let file = menu("File")
        file.addItem(withTitle:"Quick Add",action:#selector(addTask),keyEquivalent:"n").target = self
        file.addItem(withTitle:"Export Workspace…",action:#selector(exportWorkspace),keyEquivalent:"e").target = self
        file.addItem(withTitle:"Close Window",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        let edit = menu("Edit")
        for (label, action, key) in [("Undo","undo:","z"),("Redo","redo:","Z"),("Cut","cut:","x"),("Copy","copy:","c"),("Paste","paste:","v"),("Select All","selectAll:","a")] {
            edit.addItem(withTitle:label,action:NSSelectorFromString(action),keyEquivalent:key)
        }
        edit.addItem(.separator())
        edit.addItem(withTitle:"Search…",action:#selector(search),keyEquivalent:"k").target = self
        let windows = menu("Window")
        windows.addItem(withTitle:"Minimize",action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        windows.addItem(withTitle:"Zoom",action:#selector(NSWindow.performZoom(_:)),keyEquivalent:"")
        NSApp.windowsMenu = windows
        NSApp.mainMenu = bar
    }
}
// macOS ties scheduled alerts to the exact build that made them, and a newer build can't see or cancel them.
// macos/install.sh runs this on the old copy before replacing it.
if CommandLine.arguments.contains("--clear-reminders") {
    Task {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        center.removeAllDeliveredNotifications()
        for _ in 0..<20 {
            if await center.pendingNotificationRequests().isEmpty { exit(0) }
            try? await Task.sleep(for: .milliseconds(100))
        }
        exit(1)
    }
    dispatchMain()
}
MainActor.assumeIsolated {
let app = NSApplication.shared
let delegate = Desktop()
app.setActivationPolicy(.regular)
app.delegate = delegate
withExtendedLifetime(delegate) { app.run() }
}
