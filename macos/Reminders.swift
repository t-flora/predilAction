import AppKit
import UserNotifications

@MainActor
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    private let center = UNUserNotificationCenter.current()
    private let defaults = UserDefaults.standard
    private var latest: String?
    private var refreshing = false
    private var dirty = false
    private var problem: String?
    private var permissionRequested = false
    private var waitingToQuit = false
    private var authorizing = false
    var open: ((String, Int, Int) -> Void)?

    override init() {
        super.init()
        defaults.register(defaults:["taskMinutes":15, "predictionAlerts":true])
        center.delegate = self
    }

    func update(_ json: String) {
        latest = json
        dirty = true
        guard !refreshing else { return }
        refreshing = true
        Task {
            repeat {
                dirty = false
                do {
                    try await reconcile()
                    problem = nil
                } catch {
                    problem = error.localizedDescription
                }
            } while dirty
            refreshing = false
            if waitingToQuit { NSApp.reply(toApplicationShouldTerminate:true) }
        }
    }

    func refresh() {
        if let latest { update(latest) }
    }
    func shouldQuit() -> NSApplication.TerminateReply {
        if refreshing && !authorizing {
            waitingToQuit = true
            return .terminateLater
        }
        return .terminateNow
    }

    private func reconcile() async throws {
        let settings = await center.notificationSettings()
        if settings.authorizationStatus == .notDetermined && !permissionRequested {
            permissionRequested = true
            authorizing = true
            defer { authorizing = false }
            guard try await center.requestAuthorization(options:[.alert,.sound]) else { return }
        } else if settings.authorizationStatus != .authorized && settings.authorizationStatus != .provisional {
            return
        }
        permissionRequested = true
        guard let latest else { return }
        let scheduled = defaults.dictionary(forKey:"taskTimes") as? [String:Double] ?? [:]
        let plan = try ReminderPlan(json:latest, minutes:defaults.integer(forKey:"taskMinutes"),
                                    predictions:defaults.bool(forKey:"predictionAlerts"),now:Date(),scheduled:scheduled)
        let pending = await center.pendingNotificationRequests()
        let existing = Dictionary(uniqueKeysWithValues:pending.map { ($0.identifier,$0) })
        let desired = Set(plan.alerts.map(\.id))
        let stale = existing.keys.filter { $0.hasPrefix(ReminderPlan.prefix) && !desired.contains($0) }
        if !stale.isEmpty { center.removePendingNotificationRequests(withIdentifiers:Array(stale)) }
        let delivered = await center.deliveredNotifications().map { $0.request.identifier }
        let obsolete = delivered.filter { $0.hasPrefix(ReminderPlan.prefix) && !plan.active.contains($0) }
        if !obsolete.isEmpty { center.removeDeliveredNotifications(withIdentifiers:obsolete) }
        var times = plan.taskTimes
        var failure: Error?
        for alert in plan.alerts {
            if let request = existing[alert.id],
               (request.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() == alert.fire,
               request.content.title == alert.title, request.content.body == alert.body { continue }
            let content = UNMutableNotificationContent()
            content.title = alert.title
            content.body = alert.body
            content.sound = .default
            let trigger = UNCalendarNotificationTrigger(dateMatching:alert.components,repeats:false)
            guard trigger.nextTriggerDate() != nil else { continue }
            do {
                try await center.add(UNNotificationRequest(identifier:alert.id,content:content,trigger:trigger))
            } catch {
                times.removeValue(forKey:alert.id)
                failure = error
            }
        }
        defaults.set(times,forKey:"taskTimes")
        if let failure { throw failure }
    }

    func preferences(for window: NSWindow) {
        Task {
            let settings = await center.notificationSettings()
            let pending = await center.pendingNotificationRequests()
            let dates = pending.compactMap { request -> Date? in
                guard request.identifier.hasPrefix(ReminderPlan.prefix) else {return nil}
                return (request.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate()
            }.sorted()
            let alert = NSAlert()
            alert.messageText = "Notifications"
            var status: String
            if let problem {
                status = "Scheduling failed. " + problem
            } else if settings.authorizationStatus != .authorized && settings.authorizationStatus != .provisional {
                status = "Allow PredilAction in System Settings → Notifications to receive reminders."
            } else {
                let f = ReminderPlan.formatter("MMM d, h:mm a")
                status = "\(dates.count) scheduled on this Mac."
                if !dates.isEmpty {
                    status += "\n" + dates.prefix(3).map { f.string(from:$0) + " CT" }.joined(separator:" · ")
                }
                if settings.alertSetting == .disabled { status += "\nBanners are disabled in System Settings." }
            }
            alert.informativeText = status
            let lead = NSPopUpButton(frame:.zero,pullsDown:false)
            for n in [0,5,10,15,30,60] {
                lead.addItem(withTitle:n == 0 ? "Off" : "\(n) minutes before")
                lead.lastItem?.tag = n
            }
            lead.selectItem(withTag:defaults.integer(forKey:"taskMinutes"))
            let row = NSStackView(views:[NSTextField(labelWithString:"Task reminders"),lead])
            row.orientation = .horizontal
            let predictions = NSButton(checkboxWithTitle:"Remind me when predictions close",target:nil,action:nil)
            predictions.state = defaults.bool(forKey:"predictionAlerts") ? .on : .off
            let stack = NSStackView(views:[row,predictions])
            stack.orientation = .vertical
            stack.alignment = .leading
            stack.spacing = 10
            stack.frame = NSRect(x:0,y:0,width:305,height:64)
            alert.accessoryView = stack
            alert.addButton(withTitle:"Save")
            alert.addButton(withTitle:"Cancel")
            alert.beginSheetModal(for:window) { response in
                guard response == .alertFirstButtonReturn else {return}
                self.defaults.set(lead.selectedTag(),forKey:"taskMinutes")
                self.defaults.set(predictions.state == .on,forKey:"predictionAlerts")
                self.refresh()
            }
        }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner,.list,.sound])
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        let parts = response.notification.request.identifier.components(separatedBy:".")
        if response.actionIdentifier == UNNotificationDefaultActionIdentifier,
           parts.count == 4, parts[0] == "predil", let index = Int(parts[2]), let due = Int(parts[3]) {
            let kind = parts[1]
            Task { @MainActor in self.open?(kind,index,due) }
        }
        completionHandler()
    }
}
