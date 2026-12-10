import ExpoModulesCore
import UIKit

public final class KivoraRuntimeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KivoraRuntime")
    Events("runtime")
    OnCreate {
      Task { @MainActor [weak self] in
        KivoraRuntime.shared.onChange = { [weak self] value in self?.sendEvent("runtime", value) }
      }
    }
    OnDestroy {
      Task { @MainActor in KivoraRuntime.shared.shutdown() }
    }
    AsyncFunction("beginLaunch") { () async -> [String: Bool] in await KivoraRuntime.shared.beginLaunch() }
    AsyncFunction("configureRecovery") { (enabled: Bool) async in await KivoraRuntime.shared.configureRecovery(enabled) }
    AsyncFunction("markInteractive") { () async in await KivoraRuntime.shared.markInteractive() }
    AsyncFunction("watch") { (enabled: Bool) async -> [String: Any] in await KivoraRuntime.shared.watch(enabled) }
  }
}

@MainActor
final class KivoraRuntime {
  static let shared = KivoraRuntime()
  var onChange: (([String: Any]) -> Void)?
  private let defaults = UserDefaults.standard
  private var observers: [NSObjectProtocol] = []
  private var watching = false
  private var began = false
  private var offer = false
  private var stableTimer: Timer?
  private let prefix = "kivora.recovery."

  func beginLaunch() -> [String: Bool] {
    if !began {
      began = true
      if defaults.bool(forKey: prefix + "enabled") {
        let age = Date().timeIntervalSince1970 - defaults.double(forKey: prefix + "started")
        let recent = age >= 0 && age < 600
        let failures = defaults.bool(forKey: prefix + "pending") && recent ? defaults.integer(forKey: prefix + "failures") + 1 : 0
        defaults.set(failures, forKey: prefix + "failures")
        offer = failures >= 2
        markPending()
      }
      configureObservers()
    }
    return ["offerRecovery": offer]
  }

  func configureRecovery(_ enabled: Bool) {
    let wasEnabled = defaults.bool(forKey: prefix + "enabled")
    defaults.set(enabled, forKey: prefix + "enabled")
    if !enabled { finishLaunch() }
    else if !wasEnabled { markPending(); markInteractive() }
    configureObservers()
  }

  private func markPending() {
    defaults.set(true, forKey: prefix + "pending")
    defaults.set(Date().timeIntervalSince1970, forKey: prefix + "started")
  }

  func markInteractive() {
    stableTimer?.invalidate()
    guard defaults.bool(forKey: prefix + "enabled"), UIApplication.shared.applicationState == .active else { return }
    // A grace interval catches repeated failures during experimental initialization.
    // It does not identify a crash cause and is never presented as such.
    stableTimer = Timer.scheduledTimer(withTimeInterval: 15, repeats: false) { [weak self] _ in
      Task { @MainActor in self?.finishLaunch() }
    }
  }

  private func finishLaunch() {
    stableTimer?.invalidate()
    stableTimer = nil
    defaults.set(false, forKey: prefix + "pending")
    defaults.set(0, forKey: prefix + "failures")
  }

  func watch(_ enabled: Bool) -> [String: Any] {
    watching = enabled
    configureObservers()
    return snapshot()
  }

  private func configureObservers() {
    observers.forEach { NotificationCenter.default.removeObserver($0) }
    observers.removeAll()
    guard watching || defaults.bool(forKey: prefix + "enabled") else { return }
    _ = ProcessInfo.processInfo.thermalState
    for name in [Notification.Name.NSProcessInfoPowerStateDidChange, ProcessInfo.thermalStateDidChangeNotification,
                 UIApplication.willResignActiveNotification, UIApplication.didBecomeActiveNotification] {
      observers.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
        Task { @MainActor in
          guard let self else { return }
          // Ordinary deactivation/closing is not a failed cold launch.
          if note.name == UIApplication.willResignActiveNotification { self.finishLaunch() }
          if self.watching { self.onChange?(self.snapshot()) }
        }
      })
    }
  }

  private func snapshot() -> [String: Any] {
    let screen = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first?.screen
    return ["available": true, "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled,
            "thermal": ProcessInfo.processInfo.thermalState.rawValue,
            "active": UIApplication.shared.applicationState == .active,
            "maximumFrameRate": screen?.maximumFramesPerSecond ?? 60]
  }

  func shutdown() {
    stableTimer?.invalidate()
    stableTimer = nil
    watching = false
    observers.forEach { NotificationCenter.default.removeObserver($0) }
    observers.removeAll()
    onChange = nil
  }
}
