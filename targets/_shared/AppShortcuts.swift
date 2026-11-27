// Siri and Shortcuts for Daily Ritual. Linked into the iPhone app (and, as a shared file, the watch
// target, where it compiles to nothing). Each action opens the app at the right place with a link
// the app already understands; the phrases work with Siri without any setup.
#if os(iOS)
import AppIntents
import UIKit

@available(iOS 16.0, *)
enum RitualChoice: String, AppEnum {
  case morning, night, health

  static var typeDisplayRepresentation = TypeDisplayRepresentation(name: "Routine")
  static var caseDisplayRepresentations: [RitualChoice: DisplayRepresentation] = [
    .morning: "Morning",
    .night: "Night",
    .health: "Health",
  ]

  var slot: String {
    switch self {
    case .morning: return "am"
    case .night: return "pm"
    case .health: return "health"
    }
  }
}

@available(iOS 16.0, *)
@MainActor
private func openInApp(_ link: String) async {
  guard let url = URL(string: link) else { return }
  await UIApplication.shared.open(url)
}

@available(iOS 16.0, *)
struct StartRoutineIntent: AppIntent {
  static var title: LocalizedStringResource = "Start a routine"
  static var description = IntentDescription("Opens the routine step by step, with timers.")
  static var openAppWhenRun = true

  @Parameter(title: "Routine", default: .morning)
  var routine: RitualChoice

  @MainActor
  func perform() async throws -> some IntentResult {
    await openInApp("dailyritual://guide?slot=\(routine.slot)")
    return .result()
  }
}

@available(iOS 16.0, *)
struct LogWaterIntent: AppIntent {
  static var title: LocalizedStringResource = "Log water"
  static var description = IntentDescription("Adds a glass of water to today.")
  static var openAppWhenRun = true

  @Parameter(title: "Millilitres", default: 250, inclusiveRange: (50, 2000))
  var ml: Int

  @MainActor
  func perform() async throws -> some IntentResult {
    await openInApp("dailyritual://water?add=\(ml)")
    return .result()
  }
}

@available(iOS 16.0, *)
struct ReappliedSpfIntent: AppIntent {
  static var title: LocalizedStringResource = "Reapplied sunscreen"
  static var description = IntentDescription("Logs that you just put sunscreen on again.")
  static var openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openInApp("dailyritual://spf")
    return .result()
  }
}

@available(iOS 16.0, *)
struct OpenTodayIntent: AppIntent {
  static var title: LocalizedStringResource = "Open Today"
  static var description = IntentDescription("Shows today's routines.")
  static var openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openInApp("dailyritual://")
    return .result()
  }
}

@available(iOS 16.0, *)
struct DailyRitualShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: StartRoutineIntent(),
      phrases: [
        "Start my \(\.$routine) routine in \(.applicationName)",
        "Start my \(\.$routine) routine with \(.applicationName)",
        "\(.applicationName) \(\.$routine) routine",
      ],
      shortTitle: "Start routine",
      systemImageName: "play.circle"
    )
    AppShortcut(
      intent: LogWaterIntent(),
      phrases: [
        "Log water in \(.applicationName)",
        "Add a glass of water in \(.applicationName)",
        "I drank water in \(.applicationName)",
      ],
      shortTitle: "Log water",
      systemImageName: "drop.fill"
    )
    AppShortcut(
      intent: ReappliedSpfIntent(),
      phrases: [
        "Reapplied sunscreen in \(.applicationName)",
        "Log sunscreen in \(.applicationName)",
      ],
      shortTitle: "Reapplied SPF",
      systemImageName: "sun.max"
    )
    AppShortcut(
      intent: OpenTodayIntent(),
      phrases: [
        "Show today in \(.applicationName)",
        "Open my routine in \(.applicationName)",
      ],
      shortTitle: "Today",
      systemImageName: "checklist"
    )
  }
}
#endif
