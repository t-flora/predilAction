import AppKit
import WebKit
import UniformTypeIdentifiers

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
    func save(_ text: String, replacing expected: String?) throws {
        guard try read() == expected else {
            throw NSError(domain: "Workspace", code: 1, userInfo: [NSLocalizedDescriptionKey:"Workspace changed on disk. Reopen the app before editing."])
        }
        let parent = file.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: parent, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        try Data(text.utf8).write(to: file, options: .atomic)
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
            case "predil.notifications":
                completionHandler("")
                notificationSettings()
            case "predil.export":
                completionHandler("")
                if let text = defaultText { export(text) }
            default: completionHandler(nil)
            }
        } catch {
            completionHandler(nil)
            let alert = NSAlert(error: error)
            alert.beginSheetModal(for: window)
        }
    }

    func export(_ text: String) {
        let panel = NSSavePanel()
        panel.allowedContentTypes = [.json]
        panel.nameFieldStringValue = "PredilAction.json"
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
        let windows = menu("Window")
        windows.addItem(withTitle:"Minimize",action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        windows.addItem(withTitle:"Zoom",action:#selector(NSWindow.performZoom(_:)),keyEquivalent:"")
        NSApp.windowsMenu = windows
        NSApp.mainMenu = bar
    }
}
MainActor.assumeIsolated {
let app = NSApplication.shared
let delegate = Desktop()
app.setActivationPolicy(.regular)
app.delegate = delegate
withExtendedLifetime(delegate) { app.run() }
}
