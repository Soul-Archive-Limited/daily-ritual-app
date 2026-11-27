import SwiftUI
import WidgetKit

// Watch face complications. The watch app saves today's summary (sent by the iPhone) into the shared
// app group; this reads the share done, the next step and the streak from it.

private let group = "group.com.soularchive.dailyritual"

struct Glance: Decodable {
  struct Next: Decodable { let name: String; let slot: String }
  struct Words: Decodable { let today: String; let allDone: String }
  let day: String
  let p: Double
  let streak: Int
  let next: Next?
  let words: Words
}

struct Entry: TimelineEntry {
  let date: Date
  let glance: Glance?
}

struct Provider: TimelineProvider {
  func load() -> Glance? {
    guard let data = UserDefaults(suiteName: group)?.data(forKey: "lastSummary") else { return nil }
    return try? JSONDecoder().decode(Glance.self, from: data)
  }
  func placeholder(in context: Context) -> Entry { Entry(date: Date(), glance: nil) }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    completion(Entry(date: Date(), glance: load()))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    // The watch app reloads this when a new summary arrives; otherwise check again in an hour.
    let entry = Entry(date: Date(), glance: load())
    completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(3600))))
  }
}

/// Yesterday's summary doesn't count for today.
private func share(_ g: Glance?) -> Double {
  guard let g else { return 0 }
  let f = DateFormatter()
  f.dateFormat = "yyyy-MM-dd"
  return g.day == f.string(from: Date()) ? g.p : 0
}

struct ComplicationView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    let p = share(entry.glance)
    switch family {
    case .accessoryCircular:
      Gauge(value: p) {
        Image(systemName: "sparkles")
      } currentValueLabel: {
        Text("\(Int((p * 100).rounded()))")
      }
      .gaugeStyle(.accessoryCircularCapacity)
      .tint(Color.accentColor)
      .widgetAccentable()
    case .accessoryCorner:
      Text("\(Int((p * 100).rounded()))%")
        .widgetCurvesContent()
        .widgetLabel {
          Gauge(value: p) { Text("") }.tint(Color.accentColor)
        }
    case .accessoryInline:
      Text("Daily Ritual \(Int((p * 100).rounded()))%")
    default:
      HStack(spacing: 8) {
        Gauge(value: p) { Text("") } currentValueLabel: { Text("\(Int((p * 100).rounded()))") }
          .gaugeStyle(.accessoryCircularCapacity)
          .tint(Color.accentColor)
        VStack(alignment: .leading, spacing: 1) {
          if let n = entry.glance?.next, p < 1 {
            Text(n.slot).font(.caption2).foregroundStyle(.secondary)
            Text(n.name).font(.headline).lineLimit(2)
          } else {
            Text(entry.glance?.words.today ?? "Daily Ritual").font(.caption2).foregroundStyle(.secondary)
            Text(entry.glance?.words.allDone ?? "").font(.headline).lineLimit(2)
          }
        }
      }
      .widgetAccentable()
    }
  }
}

@main
struct DailyRitualComplication: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "DailyRitualComplication", provider: Provider()) { entry in
      ComplicationView(entry: entry)
        .containerBackground(.clear, for: .widget)
    }
    .configurationDisplayName("Daily Ritual")
    .description("Today's ring and your next step.")
    .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
  }
}
