import SwiftUI
import WatchConnectivity
import WatchKit
import WidgetKit

// MARK: - What the iPhone sends

struct Summary: Codable {
  struct Slot: Codable, Identifiable { let id: String; let name: String; let d: Int; let n: Int }
  struct Next: Codable { let id: String; let name: String; let product: String; let slot: String; let kind: String }
  struct Item: Codable, Identifiable {
    let id: String; let name: String; var done: Bool
    /// How long the step takes, when its note says ("2 minutes"): a timer on the watch
    let secs: Int?
  }
  struct Water: Codable { var ml: Int; let goal: Int }
  struct Sun: Codable { let uv: Int; let line: String }
  struct Words: Codable {
    let today: String; let upNext: String; let done: String; let allDone: String
    let water: String; let glass: String; let reapplied: String; let streak: String; let openPhone: String
    /// Optional: older iPhone versions don't send it
    let timer: String?
  }
  let day: String
  var p: Double
  let streak: Int
  let counts: Bool
  let slots: [Slot]
  let next: Next?
  var steps: [Item]
  var water: Water?
  let sun: Sun?
  let words: Words
}

// MARK: - Link to the iPhone

final class Model: NSObject, ObservableObject, WCSessionDelegate {
  @Published var summary: Summary?
  private let key = "lastSummary"

  override init() {
    super.init()
    if let data = UserDefaults.standard.data(forKey: key) {
      summary = try? JSONDecoder().decode(Summary.self, from: data)
    }
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
  }

  private func take(_ context: [String: Any]) {
    guard let json = context["today"] as? String, let data = json.data(using: .utf8),
      let s = try? JSONDecoder().decode(Summary.self, from: data)
    else { return }
    UserDefaults.standard.set(data, forKey: key)
    // The watch face complications read it from the shared app group.
    UserDefaults(suiteName: "group.com.soularchive.dailyritual")?.set(data, forKey: key)
    WidgetCenter.shared.reloadAllTimelines()
    DispatchQueue.main.async { self.summary = s }
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    take(session.receivedApplicationContext)
  }

  func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) { take(context) }

  /// Sends a tap to the iPhone: right away when it's reachable, otherwise queued until it is.
  private func send(_ message: [String: Any]) {
    let s = WCSession.default
    if s.isReachable {
      s.sendMessage(message, replyHandler: nil) { _ in s.transferUserInfo(message) }
    } else {
      s.transferUserInfo(message)
    }
  }

  func tick(_ id: String) {
    guard var s = summary else { return }
    WKInterfaceDevice.current().play(.success)
    if let i = s.steps.firstIndex(where: { $0.id == id }) { s.steps[i].done = true }
    let left = s.steps.filter { !$0.done }.count
    s.p = min(1, s.p + (left >= 0 ? 0.02 : 0))
    summary = s
    send(["action": "tick", "id": id, "day": s.day])
  }

  func addWater(_ ml: Int) {
    guard var s = summary else { return }
    WKInterfaceDevice.current().play(.click)
    s.water?.ml += ml
    summary = s
    send(["action": "water", "ml": ml, "day": s.day])
  }

  func reapplied() {
    guard let s = summary else { return }
    WKInterfaceDevice.current().play(.success)
    send(["action": "spf", "day": s.day])
  }
}

// MARK: - Look

let aura = AngularGradient(
  colors: [Color(red: 1, green: 0.70, blue: 0.48), Color(red: 0.93, green: 0.42, blue: 0.61), Color(red: 0.61, green: 0.48, blue: 0.95), Color(red: 1, green: 0.70, blue: 0.48)],
  center: .center)

struct Ring: View {
  let p: Double
  var size: CGFloat = 84
  var body: some View {
    ZStack {
      Circle().stroke(Color.white.opacity(0.12), lineWidth: size * 0.1)
      Circle()
        .trim(from: 0, to: max(0.02, min(1, p)))
        .stroke(aura, style: StrokeStyle(lineWidth: size * 0.1, lineCap: .round))
        .rotationEffect(.degrees(-90))
        .animation(.easeOut(duration: 0.4), value: p)
      Text("\(Int((p * 100).rounded()))%")
        .font(.system(size: size * 0.27, weight: .semibold, design: .rounded))
        .monospacedDigit()
    }
    .frame(width: size, height: size)
  }
}

/// The app's rose, for labels (the accent asset can render grey on some faces).
let rose = Color(red: 0.96, green: 0.56, blue: 0.72)

/// "2:00" for 120 seconds.
func clock(_ secs: Int) -> String { String(format: "%d:%02d", secs / 60, secs % 60) }

/// The step's timer: a button with its length, then a live countdown; a tap on the wrist when it ends.
struct StepTimer: View {
  let id: String
  let secs: Int
  let label: String
  @State private var endsAt: Date?
  var body: some View {
    Group {
      if let e = endsAt {
        Text(timerInterval: Date()...e, countsDown: true)
          .font(.system(size: 22, weight: .semibold, design: .rounded))
          .monospacedDigit()
          .foregroundStyle(Color.accentColor)
          .onTapGesture { endsAt = nil }
      } else {
        Button {
          WKInterfaceDevice.current().play(.start)
          endsAt = Date().addingTimeInterval(TimeInterval(secs))
        } label: {
          Label("\(label) \(clock(secs))", systemImage: "timer")
        }
        .buttonStyle(.bordered)
      }
    }
    .task(id: endsAt) {
      guard let e = endsAt else { return }
      try? await Task.sleep(nanoseconds: UInt64(max(0, e.timeIntervalSinceNow) * 1_000_000_000))
      if !Task.isCancelled, endsAt == e {
        WKInterfaceDevice.current().play(.notification)
        endsAt = nil
      }
    }
    .id(id)
  }
}

struct TodayPage: View {
  @EnvironmentObject var model: Model
  let s: Summary
  var body: some View {
    ScrollView {
      if let n = s.next, s.steps.contains(where: { $0.id == n.id && !$0.done }) {
        VStack(spacing: 10) {
          // The ring beside the step, so the buttons fit without scrolling.
          HStack(spacing: 10) {
            Ring(p: s.p, size: 56)
            VStack(alignment: .leading, spacing: 2) {
              Text("\(s.words.upNext) · \(n.slot)")
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(rose)
                .lineLimit(1)
              Text(n.name)
                .font(.system(size: 16, weight: .semibold))
                .lineLimit(2)
            }
            Spacer(minLength: 0)
          }
          if let secs = s.steps.first(where: { $0.id == n.id })?.secs, secs > 0 {
            StepTimer(id: n.id, secs: secs, label: s.words.timer ?? "")
          }
          Button(s.words.done) { model.tick(n.id) }
            .buttonStyle(.borderedProminent)
            .tint(.white)
            .foregroundStyle(.black)
        }
      } else {
        VStack(spacing: 8) {
          Ring(p: s.p, size: 84)
          Text(s.words.allDone).font(.system(size: 15, weight: .semibold))
          if s.streak > 0 { Text(s.words.streak).font(.footnote).foregroundStyle(.secondary) }
        }
      }
    }
    .padding(.horizontal, 4)
  }
}

struct StepsPage: View {
  @EnvironmentObject var model: Model
  let s: Summary
  var body: some View {
    List {
      ForEach(s.steps) { st in
        Button {
          if !st.done { model.tick(st.id) }
        } label: {
          HStack(spacing: 10) {
            Image(systemName: st.done ? "checkmark.circle.fill" : "circle")
              .foregroundStyle(st.done ? Color.green : Color.accentColor)
              .font(.system(size: 20))
            Text(st.name)
              .strikethrough(st.done)
              .foregroundStyle(st.done ? .secondary : .primary)
          }
        }
      }
    }
    .navigationTitle(s.next?.slot ?? s.words.today)
  }
}

struct WaterSunPage: View {
  @EnvironmentObject var model: Model
  let s: Summary
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 10) {
        if let w = s.water {
          Text(s.words.water.uppercased()).font(.system(size: 11, weight: .bold)).foregroundStyle(.cyan)
          HStack(alignment: .firstTextBaseline, spacing: 4) {
            Text(String(format: "%.1f", Double(w.ml) / 1000)).font(.system(size: 30, weight: .semibold, design: .rounded))
            Text(String(format: "/ %.1f L", Double(w.goal) / 1000)).foregroundStyle(.secondary)
          }
          ProgressView(value: min(1, Double(w.ml) / Double(max(1, w.goal)))).tint(.cyan)
          Button(s.words.glass) { model.addWater(250) }.tint(.cyan)
        }
        if let sun = s.sun {
          Divider().padding(.vertical, 4)
          Text("UV \(sun.uv)").font(.system(size: 26, weight: .semibold, design: .rounded))
          Text(sun.line).font(.footnote).foregroundStyle(.secondary)
          Button(s.words.reapplied) { model.reapplied() }.tint(.orange)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }
}

struct Root: View {
  @EnvironmentObject var model: Model
  // Debug builds can open on a page (DR_PAGE=1 or 2) for screenshots; release always opens on Today.
  #if DEBUG
    @State private var page = Int(ProcessInfo.processInfo.environment["DR_PAGE"] ?? "") ?? 0
  #else
    @State private var page = 0
  #endif
  var body: some View {
    if let s = model.summary {
      TabView(selection: $page) {
        TodayPage(s: s).tag(0)
        NavigationStack { StepsPage(s: s) }.tag(1)
        WaterSunPage(s: s).tag(2)
      }
      .tabViewStyle(.verticalPage)
    } else {
      VStack(spacing: 10) {
        Ring(p: 0, size: 70)
        Text("Open Daily Ritual on your iPhone").font(.footnote).multilineTextAlignment(.center)
      }
    }
  }
}

@main
struct DailyRitualWatchApp: App {
  @StateObject private var model = Model()
  var body: some Scene {
    WindowGroup { Root().environmentObject(model) }
  }
}
