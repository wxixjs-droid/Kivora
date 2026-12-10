import ExpoModulesCore
import NetworkExtension

// Keep the app's VPN control plane on Expo's asynchronous bridge. The sing-box
// core remains isolated in PacketTunnel; importing a JS HybridObject is unnecessary.
public final class KivoraVpnModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KivoraVpn")
    Events("state")
    OnCreate {
      Task { @MainActor [weak self] in
        KivoraVpnController.shared.onState = { [weak self] state in
          self?.sendEvent("state", state)
        }
      }
    }
    OnDestroy {
      Task { @MainActor in KivoraVpnController.shared.onState = nil }
    }
    AsyncFunction("capabilities") { () async -> [String: Bool] in
      await KivoraVpnController.shared.capabilities()
    }
    AsyncFunction("start") { (config: String) async -> [String: Any] in
      await KivoraVpnController.shared.start(config)
    }
    AsyncFunction("stop") { () async -> [String: Any] in
      await KivoraVpnController.shared.stop()
    }
    AsyncFunction("traffic") { () async -> [String: Any] in
      await KivoraVpnController.shared.traffic()
    }
  }
}

@MainActor
private final class KivoraVpnController {
  static let shared = KivoraVpnController()
  var onState: (([String: Any]) -> Void)?
  private var manager: NETunnelProviderManager?
  private var observer: NSObjectProtocol?
  private var generation = 0
  private var starting = false
  private var host: String { Bundle.main.bundleIdentifier ?? "com.kefir1.kivora" }
  private var extensionID: String { "\(host).PacketTunnel" }
  // PacketTunnel uses AppGroupIdentifier from Info.plist. A signer may change
  // the host bundle ID, so deriving a different group from it splits the pair.
  private var groupID: String {
    Bundle.main.object(forInfoDictionaryKey: "AppGroupIdentifier") as? String ?? ""
  }

  private init() {
    observer = NotificationCenter.default.addObserver(
      forName: .NEVPNStatusDidChange, object: nil, queue: .main
    ) { [weak self] notification in
      Task { @MainActor in
        guard let self, let connection = notification.object as? NEVPNConnection,
          let current = self.manager?.connection, connection === current else { return }
        // A newly saved profile is disconnected before startVPNTunnel. Do not
        // publish that intermediate state as a failed connection attempt.
        if self.starting && (current.status == .disconnected || current.status == .invalid) { return }
        self.onState?(self.snapshot())
      }
    }
  }

  func capabilities() -> [String: Bool] {
    let included = Bundle.main.builtInPlugInsURL.flatMap {
      try? FileManager.default.contentsOfDirectory(at: $0, includingPropertiesForKeys: nil)
    }?.contains { Bundle(url: $0)?.bundleIdentifier == extensionID } ?? false
    return ["vpn": included, "trafficStats": included]
  }

  private func snapshot(success: Bool = true, error: String = "") -> [String: Any] {
    let status: String
    switch manager?.connection.status ?? .disconnected {
    case .connected: status = "Started"
    case .connecting, .reasserting: status = "Starting"
    case .disconnecting: status = "Stopping"
    default: status = "Stopped"
    }
    return ["success": success, "status": status, "errorCode": error,
      "running": status == "Started" || status == "Starting",
      "updatedAt": Date().timeIntervalSince1970 * 1000]
  }

  private func failure(_ code: String) -> [String: Any] {
    let result: [String: Any] = ["success": false, "status": "Stopped",
      "running": false, "errorCode": code, "updatedAt": Date().timeIntervalSince1970 * 1000]
    onState?(result)
    return result
  }

  private func load() async throws -> NETunnelProviderManager {
    let all = try await NETunnelProviderManager.loadAllFromPreferences()
    return all.first {
      ($0.protocolConfiguration as? NETunnelProviderProtocol)?.providerBundleIdentifier == extensionID
    } ?? NETunnelProviderManager()
  }

  func start(_ config: String) async -> [String: Any] {
    KivoraTcpProbes.shared.cancelAll()
    generation += 1
    let attempt = generation
    starting = true
    defer { if generation == attempt { starting = false } }
    guard capabilities()["vpn"] == true else { return failure("IOS_EXTENSION_MISSING") }
    guard let data = config.data(using: .utf8),
      (try? JSONSerialization.jsonObject(with: data)) is [String: Any]
    else { return failure("INVALID_CONFIG") }
    guard let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupID)
    else { return failure("APP_GROUP_UNAVAILABLE") }
    do {
      let next = try await load()
      guard generation == attempt else { return snapshot() }
      manager = next
      let options: [String: NSObject] = ["configContent": config as NSString,
        "systemProxyEnabled": false as NSNumber, "allowBypass": false as NSNumber,
        "showRealtimeTraffic": true as NSNumber, "includeAllNetworks": false as NSNumber,
        "manualStart": true as NSNumber]
      let encoded = try PropertyListSerialization.data(fromPropertyList: options, format: .binary, options: 0)
      try encoded.write(to: container.appendingPathComponent("start_options.plist"),
        options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
      let tunnel = NETunnelProviderProtocol()
      tunnel.providerBundleIdentifier = extensionID
      tunnel.serverAddress = "Kivora"
      tunnel.providerConfiguration = ["appGroupIdentifier": groupID]
      next.protocolConfiguration = tunnel
      next.localizedDescription = "Kivora"
      next.isEnabled = true
      // This is the system authorization step. iOS presents Add VPN
      // Configuration on first save, before the tunnel can be started.
      try await next.saveToPreferences()
      guard generation == attempt else { return snapshot() }
      try await next.loadFromPreferences()
      guard generation == attempt else { return snapshot() }
      try next.connection.startVPNTunnel(options: options)
      var observedStarting = false
      for tick in 0..<150 {
        guard generation == attempt else { return snapshot() }
        let status = next.connection.status
        if status == .connected { return snapshot() }
        if status == .connecting || status == .reasserting { observedStarting = true }
        if (status == .disconnected || status == .invalid) && (observedStarting || tick >= 10) {
          return failure("TUNNEL_START_FAILED")
        }
        try await Task.sleep(nanoseconds: 200_000_000)
      }
      next.connection.stopVPNTunnel()
      return failure("TUNNEL_START_TIMEOUT")
    } catch {
      guard generation == attempt else { return snapshot() }
      // Return stable codes only. Native error descriptions can contain paths
      // or subscription data and must never enter JS logs.
      let native = error as NSError
      let denied = native.domain == NSCocoaErrorDomain && native.code == NSUserCancelledError
      return failure(denied ? "VPN_PERMISSION_DENIED" : "VPN_CONFIGURATION_FAILED")
    }
  }

  func stop() async -> [String: Any] {
    generation += 1
    let attempt = generation
    starting = false
    do {
      if manager == nil { manager = try await load() }
      guard generation == attempt else { return snapshot() }
      let initial = manager?.connection.status ?? .disconnected
      if initial == .disconnected || initial == .invalid { return snapshot() }
      manager?.connection.stopVPNTunnel()
      for _ in 0..<30 {
        guard generation == attempt else { return snapshot() }
        let status = manager?.connection.status ?? .disconnected
        if status == .disconnected || status == .invalid { return snapshot() }
        try await Task.sleep(nanoseconds: 100_000_000)
      }
      return snapshot(success: false, error: "TUNNEL_STOP_TIMEOUT")
    } catch { return failure("VPN_CONFIGURATION_FAILED") }
  }

  func traffic() async -> [String: Any] {
    guard let session = manager?.connection as? NETunnelProviderSession, session.status == .connected,
      let message = try? PropertyListSerialization.data(
        fromPropertyList: ["command": "traffic"], format: .binary, options: 0)
    else { return ["available": false] }
    return await withCheckedContinuation { continuation in
      var completed = false
      let finish: @MainActor ([String: Any]) -> Void = { result in
        guard !completed else { return }
        completed = true
        continuation.resume(returning: result)
      }
      do {
        try session.sendProviderMessage(message) { response in
          Task { @MainActor in
            let result = response.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
            finish(result ?? ["available": false])
          }
        }
      } catch { finish(["available": false]) }
      Task { @MainActor in
        try? await Task.sleep(nanoseconds: 2_000_000_000)
        finish(["available": false])
      }
    }
  }
}
