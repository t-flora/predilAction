import Foundation

struct ReminderPlan {
    struct Records: Decodable {
        struct TaskItem: Decodable {
            let name: String, d: String, t: String
            let done: Bool?
        }
        struct Prediction: Decodable {
            let name: String, end: Double
            let result: String?
        }
        let tasks: [TaskItem], predictions: [Prediction]
    }

    struct Alert {
        let id: String, title: String, body: String
        let fire: Date, deadline: Date
        var components: DateComponents {
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = TimeZone(secondsFromGMT: 0)!
            return calendar.dateComponents([.timeZone,.year,.month,.day,.hour,.minute,.second], from: fire)
        }
    }

    static let prefix = "predil."
    static func formatter(_ pattern: String) -> DateFormatter {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "America/Chicago")
        f.dateFormat = pattern
        return f
    }

    // Task and prediction indices are append-only in the v1 workspace.
    // A changed deadline invalidates the old request, even for a shared task.
    var active = Set<String>()
    var alerts: [Alert] = []
    var taskTimes: [String:Double] = [:]

    init(json: String, minutes: Int, predictions: Bool, now: Date,
         scheduled: [String:Double]) throws {
        let records = try JSONDecoder().decode(Records.self, from: Data(json.utf8))
        let parse = Self.formatter("yyyy-MM-dd HH:mm")
        let display = Self.formatter("h:mm a")
        if minutes > 0 {
            for (i, t) in records.tasks.enumerated() where t.done != true {
                guard let due = parse.date(from: t.d + " " + t.t) else { continue }
                let id = Self.prefix + "task.\(i).\(Int(due.timeIntervalSince1970))"
                active.insert(id)
                guard due > now else { continue }
                let target = due.addingTimeInterval(-Double(minutes*60))
                let fire: Date
                if target > now {
                    fire = target
                } else if let previous = scheduled[id] {
                    // An already sent alert must not be repeated at each save.
                    fire = min(Date(timeIntervalSince1970:previous),now.addingTimeInterval(3))
                } else {
                    // First seen within the lead time. Give macOS time to enqueue.
                    fire = min(due, Date(timeIntervalSince1970:ceil(now.timeIntervalSince1970)+2))
                }
                taskTimes[id] = fire.timeIntervalSince1970
                guard fire > now else { continue }
                alerts.append(Alert(id:id, title:"Task due at \(display.string(from:due)) CT",
                                    body:t.name, fire:fire, deadline:due))
            }
        }
        if predictions {
            for (i,q) in records.predictions.enumerated() where q.result == nil {
                let due = Date(timeIntervalSince1970:q.end/1000)
                let id = Self.prefix + "prediction.\(i).\(Int(due.timeIntervalSince1970))"
                active.insert(id)
                if due > now {
                    alerts.append(Alert(id:id,title:"Time to resolve your prediction",
                                        body:q.name,fire:due,deadline:due))
                }
            }
        }
        alerts.sort { $0.fire < $1.fire }
    }
}
