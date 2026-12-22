import Foundation

@main
struct Tests {
    static func main() throws {
        let iso = ISO8601DateFormatter()
        let noon = iso.date(from:"2026-12-22T18:00:00Z")!
        let end = Int(noon.timeIntervalSince1970)*1000
        let data = """
        {"tasks":[{"name":"Try","d":"2026-12-22","t":"14:30"},
          {"name":"Done","d":"2026-12-22","t":"15:00","done":true},
          {"name":"Overdue","d":"2026-12-22","t":"10:00"},
          {"name":"Soon","d":"2026-12-22","t":"12:03"},
          {"name":"Summer","d":"2027-07-15","t":"14:30"}],
         "predictions":[{"name":"Due","end":\(end+10000)},
          {"name":"Past","end":\(end-3000)},{"name":"Settled","end":\(end+100000),"result":"Yes"}]}
        """
        func plan(_ json: String, _ mins: Int = 15, _ enabled: Bool = true, _ now: Date? = nil,
                  _ scheduled: [String:Double] = [:]) throws -> ReminderPlan {
            try ReminderPlan(json:json,minutes:mins,predictions:enabled,now:now ?? noon,scheduled:scheduled)
        }
        let first = try plan(data)
        assert(first.alerts.map(\.body) == ["Soon","Due","Try","Summer"])
        assert(first.alerts[0].fire == noon.addingTimeInterval(2))
        assert(first.alerts[1].fire == noon.addingTimeInterval(10))
        assert(first.alerts[2].fire == iso.date(from:"2026-12-22T20:15:00Z"))
        assert(first.alerts[3].fire == iso.date(from:"2027-07-15T19:15:00Z"))
        for alert in first.alerts {
            assert(Calendar(identifier:.gregorian).date(from:alert.components) == alert.fire)
        }
        let later = try plan(data,15,true,noon.addingTimeInterval(11),first.taskTimes)
        assert(later.alerts.map(\.body) == ["Try","Summer"])
        let disabled = try plan(data,0,false)
        assert(disabled.alerts.isEmpty)
        let onlyPrediction = try plan(data,0)
        assert(onlyPrediction.alerts.map(\.body) == ["Due"])
        let moved = try plan(data.replacingOccurrences(of:"14:30",with:"15:30"),30,false)
        assert(!moved.active.contains(first.alerts[2].id))
        assert(moved.alerts[1].fire == iso.date(from:"2026-12-22T21:00:00Z"))
        print("Passed scheduling, Chicago winter and summer, prediction cutoff, short notice, deduplication, rescheduling and opt-out checks.")
    }
}
