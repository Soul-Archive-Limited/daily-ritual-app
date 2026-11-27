import ExpoModulesCore
import WatchConnectivity

/// The iPhone end of the Apple Watch link. The app sends today's summary as the watch's
/// application context (the watch always gets the latest, even if it was asleep); the watch sends
/// back what was tapped there (a tick, water, SPF), which reaches JavaScript as an "onAction" event.
/// Actions that arrive before JavaScript is listening are kept and handed over on `pending()`.
public final class WatchLinkModule: Module {
  private let link = PhoneLink.shared

  public func definition() -> ModuleDefinition {
    Name("WatchLink")
    Events("onAction")

    OnCreate {
      self.link.onAction = { [weak self] action in
        self?.sendEvent("onAction", action)
      }
      self.link.start()
    }

    /// True when a watch is paired and the Daily Ritual watch app is installed.
    Function("isAvailable") { () -> Bool in
      guard WCSession.isSupported() else { return false }
      let s = WCSession.default
      return s.activationState == .activated && s.isPaired && s.isWatchAppInstalled
    }

    /// Today's summary as a JSON string; replaces whatever the watch had.
    Function("update") { (json: String) in
      self.link.update(json)
    }

    /// Actions that came in while the app wasn't listening yet.
    Function("pending") { () -> [[String: Any]] in
      self.link.takePending()
    }
  }
}

final class PhoneLink: NSObject, WCSessionDelegate {
  static let shared = PhoneLink()
  var onAction: (([String: Any]) -> Void)?
  private var queue: [[String: Any]] = []
  private var lastJson: String?
  private let lock = NSLock()

  func start() {
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  func update(_ json: String) {
    lock.lock()
    lastJson = json
    lock.unlock()
    push()
  }

  private func push() {
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    lock.lock()
    let json = lastJson
    lock.unlock()
    guard let json, s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
    try? s.updateApplicationContext(["today": json, "at": Date().timeIntervalSince1970])
  }

  func takePending() -> [[String: Any]] {
    lock.lock()
    defer { lock.unlock() }
    let out = queue
    queue.removeAll()
    return out
  }

  private func deliver(_ action: [String: Any]) {
    DispatchQueue.main.async {
      if let onAction = self.onAction {
        onAction(action)
      } else {
        self.lock.lock()
        self.queue.append(action)
        self.lock.unlock()
      }
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    if state == .activated { push() }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    // A different watch was paired: start again for it.
    WCSession.default.activate()
  }

  func sessionWatchStateDidChange(_ session: WCSession) { push() }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { deliver(message) }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    deliver(message)
    replyHandler(["ok": true])
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) { deliver(userInfo) }
}
