// HybridWebSocketClient.swift — Nitro HybridObject spec implementation (iOS).
// Generated base class `HybridWebSocketClientSpec` comes from Nitrogen
// (src/WebSocketClient.nitro.ts) during `nitro-ui prepare`.
internal import NitroModules
import Foundation

final class HybridWebSocketClient: HybridWebSocketClientSpec {
  private var task: URLSessionWebSocketTask?
  private var closedFired = false

  private var onOpenCb: (any Callback<(), Void>)?
  private var onMessageCb: (any Callback<(String), Void>)?
  private var onErrorCb: (any Callback<(String), Void>)?
  private var onCloseCb: (any Callback<(Double, String), Void>)?
  private let lock = NSLock()

  func connect(
    url: String,
    onOpen: any Callback<(), Void>,
    onMessage: any Callback<(String), Void>,
    onError: any Callback<(String), Void>,
    onClose: any Callback<(Double, String), Void>,
  ) throws {
    onOpenCb = onOpen
    onMessageCb = onMessage
    onErrorCb = onError
    onCloseCb = onClose
    lock.lock(); closedFired = false; lock.unlock()
    guard let components = URLComponents(string: url), let componentsUrl = components.url else {
      fireError("invalid url: \(url)")
      return
    }
    let session = URLSession(configuration: .default)
    let wsTask = session.webSocketTask(with: componentsUrl)
    task = wsTask
    wsTask.resume()
    // URLSessionWebSocketTask has no explicit open event; the first
    // receive completing (or a send probe) implies open. Probe with an
    // empty ping: ping completion handler fires once connected.
    wsTask.sendPing { [weak self] error in
      guard let self else { return }
      if let error {
        self.fireError("connect failed: \(error.localizedDescription)")
        self.fireClose(1006, "")
      } else {
        self.onOpenCb?.__nitroCallAndForget(())
        self.receiveNext()
      }
    }
  }

  func send(text: String) throws {
    task?.send(.string(text)) { [weak self] error in
      if let error {
        self?.fireError("send failed: \(error.localizedDescription)")
      }
    }
  }

  func close() throws {
    task?.cancel(with: .normalClosure, reason: nil)
    task = nil
    fireClose(1000, "")
  }

  private func receiveNext() {
    task?.receive { [weak self] result in
      guard let self else { return }
      switch result {
      case .success(let message):
        switch message {
        case .string(let text):
          self.onMessageCb?.__nitroCallAndForget(text)
        case .data(let data):
          if let text = String(data: data, encoding: .utf8) {
            self.onMessageCb?.__nitroCallAndForget(text)
          }
        @unknown default:
          break
        }
        self.receiveNext()
      case .failure(let error):
        self.fireError("receive failed: \(error.localizedDescription)")
        self.fireClose(1006, "")
      }
    }
  }

  private func fireError(_ message: String) {
    lock.lock(); let fired = closedFired; lock.unlock()
    if !fired { onErrorCb?.__nitroCallAndForget(message) }
  }

  private func fireClose(_ code: Double, _ reason: String) {
    lock.lock()
    if closedFired { lock.unlock(); return }
    closedFired = true
    lock.unlock()
    onCloseCb?.__nitroCallAndForget((code, reason))
  }
}
