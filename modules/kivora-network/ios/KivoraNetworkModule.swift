import ExpoModulesCore
import Network

public final class KivoraNetworkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KivoraNetwork")
    AsyncFunction("measureTcp") { (host: String, port: Int, timeoutMs: Int, promise: Promise) in
      guard !host.isEmpty, host.utf8.count <= 253,
            host.utf8.allSatisfy({ $0 > 32 && $0 != 127 }),
            (1...65535).contains(port),
            let endpoint = NWEndpoint.Port(rawValue: UInt16(port)) else {
        promise.resolve(-1)
        return
      }
      KivoraTcpProbes.shared.measure(host: host, port: endpoint, timeout: timeoutMs) { promise.resolve($0) }
    }
    AsyncFunction("cancelTcp") { KivoraTcpProbes.shared.cancelAll() }
  }
}

// Bound connections at the native boundary too, including overlapping JS batches.
// Cancelled timers hold only a weak reference, so completed NWConnections are
// released immediately instead of surviving until every timeout deadline.
final class KivoraTcpProbes {
  static let shared = KivoraTcpProbes()
  private let queue = DispatchQueue(label: "kivora.tcp-probes")
  private var active: [UUID: KivoraTcpProbe] = [:]
  private var pending: [() -> Void] = []
  private var cancelled: [() -> Void] = []

  func measure(host: String, port: NWEndpoint.Port, timeout: Int, resolve: @escaping (Double) -> Void) {
    queue.async {
      guard self.pending.count < 8 else { resolve(-1); return }
      self.pending.append {
        let id = UUID()
        let probe = KivoraTcpProbe(host: host, port: port, timeout: timeout, queue: self.queue) { value in
          self.active.removeValue(forKey: id)
          resolve(value)
          self.pump()
        }
        self.active[id] = probe
        probe.start()
      }
      self.cancelled.append { resolve(-1) }
      self.pump()
    }
  }

  private func pump() {
    while active.count < 2 && !pending.isEmpty {
      let start = pending.removeFirst()
      cancelled.removeFirst()
      start()
    }
  }

  func cancelAll() {
    queue.async {
      let callbacks = self.cancelled
      self.pending.removeAll()
      self.cancelled.removeAll()
      callbacks.forEach { $0() }
      Array(self.active.values).forEach { $0.finish(-1) }
    }
  }
}

private final class KivoraTcpProbe {
  private let connection: NWConnection
  private let queue: DispatchQueue
  private let timeout: Int
  private var timer: DispatchSourceTimer?
  private var completion: ((Double) -> Void)?
  private var started: UInt64 = 0

  init(host: String, port: NWEndpoint.Port, timeout: Int, queue: DispatchQueue,
       completion: @escaping (Double) -> Void) {
    connection = NWConnection(host: NWEndpoint.Host(host), port: port, using: .tcp)
    self.queue = queue
    self.timeout = max(1000, min(timeout, 10000))
    self.completion = completion
  }

  func start() {
    started = DispatchTime.now().uptimeNanoseconds
    connection.stateUpdateHandler = { [weak self] state in
      guard let self else { return }
      switch state {
      case .ready: self.finish(Double(DispatchTime.now().uptimeNanoseconds - self.started) / 1_000_000)
      case .failed, .cancelled: self.finish(-1)
      default: break
      }
    }
    let deadline = DispatchSource.makeTimerSource(queue: queue)
    deadline.schedule(deadline: .now() + .milliseconds(timeout))
    deadline.setEventHandler { [weak self] in self?.finish(-1) }
    timer = deadline
    deadline.resume()
    connection.start(queue: queue)
  }

  func finish(_ value: Double) {
    guard let callback = completion else { return }
    completion = nil
    timer?.setEventHandler {}
    timer?.cancel()
    timer = nil
    connection.stateUpdateHandler = nil
    connection.cancel()
    callback(value)
  }
}
