package com.margelo.nitro.stackbluffwebsocket

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callAndForget
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URI
import java.security.SecureRandom
import java.util.Base64
import java.util.concurrent.atomic.AtomicBoolean
import javax.net.ssl.SNIHostName
import javax.net.ssl.SSLParameters
import javax.net.ssl.SSLSocketFactory

/**
 * HybridWebSocketClient — minimal RFC 6455 WebSocket client over a raw
 * socket (no third-party dependency). NitroUI's runtime ships fetch but
 * no WebSocket global on Android, so apps install the JS polyfill from
 * `nitro-ui-websocket` which is backed by this class.
 *
 * Callbacks are invoked via `callAndForget` from the reader thread;
 * nitrogen marshals them onto the JS runtime.
 */
class HybridWebSocketClient : HybridWebSocketClientSpec() {
  private val writeLock = Any()
  private val closedFired = AtomicBoolean(false)
  private val random = SecureRandom()

  // JS calls arrive on the main thread, where socket I/O is forbidden
  // (NetworkOnMainThreadException). All writes funnel through this
  // single background thread, preserving frame order.
  private var writer: java.util.concurrent.ExecutorService? = null

  private var socket: Socket? = null
  private var input: InputStream? = null
  private var output: OutputStream? = null
  private var readerThread: Thread? = null
  @Volatile private var intentionalClose = false

  private var onOpenCb: Callback<() -> Unit>? = null
  private var onMessageCb: Callback<(text: String) -> Unit>? = null
  private var onErrorCb: Callback<(message: String) -> Unit>? = null
  private var onCloseCb: Callback<(code: Double, reason: String) -> Unit>? = null

  override fun connect(
    url: String,
    onOpen: Callback<() -> Unit>,
    onMessage: Callback<(text: String) -> Unit>,
    onError: Callback<(message: String) -> Unit>,
    onClose: Callback<(code: Double, reason: String) -> Unit>,
  ) {
    onOpenCb = onOpen
    onMessageCb = onMessage
    onErrorCb = onError
    onCloseCb = onClose
    intentionalClose = false
    closedFired.set(false)
    writer?.shutdownNow()
    writer = java.util.concurrent.Executors.newSingleThreadExecutor { r ->
      Thread(r, "NitroWebSocketWriter")
    }
    val t = Thread({ runConnection(url) }, "NitroWebSocket")
    readerThread = t
    t.start()
  }

  override fun send(text: String) {
    val out = output ?: return
    val payload = text.toByteArray(Charsets.UTF_8)
    val exec = writer
    if (exec == null) {
      fireError("send failed: not connected")
      return
    }
    exec.execute {
      synchronized(writeLock) {
        try {
          writeFrame(out, OP_TEXT, payload)
        } catch (e: Exception) {
          fireError("send failed: ${e.javaClass.simpleName}: ${e.message}")
        }
      }
    }
  }

  override fun close() {
    intentionalClose = true
    val out = output
    val exec = writer
    if (out != null && exec != null) {
      exec.execute {
        synchronized(writeLock) {
          try {
            writeFrame(out, OP_CLOSE, byteArrayOf(0x03, 0xE8.toByte()))
          } catch (_: Exception) {
          }
        }
        teardownSocket()
        fireClose(1000.0, "")
      }
    } else {
      teardownSocket()
      fireClose(1000.0, "")
    }
  }

  // ── Connection lifecycle ──────────────────────────────────────────────

  private fun runConnection(url: String) {
    var code = 1006.0
    var reason = ""
    try {
      val uri = URI(url)
      val scheme = uri.scheme?.lowercase() ?: "ws"
      val host = uri.host ?: throw IllegalArgumentException("missing host in $url")
      val port = when {
        uri.port > 0 -> uri.port
        scheme == "wss" -> 443
        else -> 80
      }
      val plain = Socket()
      plain.connect(InetSocketAddress(host, port), 10_000)
      val sock: Socket = if (scheme == "wss") {
        val factory = SSLSocketFactory.getDefault() as SSLSocketFactory
        val ssl = factory.createSocket(plain, host, port, true) as javax.net.ssl.SSLSocket
        val params = SSLParameters()
        params.serverNames = listOf(SNIHostName(host))
        ssl.sslParameters = params
        ssl.startHandshake()
        ssl
      } else {
        plain
      }
      socket = sock
      input = sock.getInputStream()
      output = sock.getOutputStream()

      handshake(uri, scheme, host, port)
      onOpenCb?.callAndForget()
      val closeInfo = readLoop()
      code = closeInfo.first
      reason = closeInfo.second
    } catch (e: Exception) {
      if (!intentionalClose) {
        reason = e.message ?: e.javaClass.simpleName
        fireError("connect failed: $reason")
      }
    } finally {
      teardownSocket()
      fireClose(code, reason)
    }
  }

  private fun handshake(uri: URI, scheme: String, host: String, port: Int) {
    val keyBytes = ByteArray(16).also { random.nextBytes(it) }
    val key = Base64.getEncoder().encodeToString(keyBytes)
    var path = uri.rawPath?.takeIf { it.isNotEmpty() } ?: "/"
    uri.rawQuery?.let { path += "?$it" }
    val hostHeader = if ((scheme == "ws" && port == 80) || (scheme == "wss" && port == 443)) host else "$host:$port"
    val request = buildString {
      append("GET $path HTTP/1.1\r\n")
      append("Host: $hostHeader\r\n")
      append("Upgrade: websocket\r\n")
      append("Connection: Upgrade\r\n")
      append("Sec-WebSocket-Key: $key\r\n")
      append("Sec-WebSocket-Version: 13\r\n")
      append("\r\n")
    }
    val out = output!!
    synchronized(writeLock) {
      out.write(request.toByteArray(Charsets.US_ASCII))
      out.flush()
    }
    // Read the status line + headers byte-by-byte so no frame bytes are
    // consumed past the header terminator.
    val stream = input!!
    val header = ByteArrayOutputStream()
    var matched = 0
    val terminator = byteArrayOf(0x0D, 0x0A, 0x0D, 0x0A)
    while (true) {
      val b = stream.read()
      if (b < 0) throw IllegalStateException("connection closed during handshake")
      header.write(b)
      matched = if (b.toByte() == terminator[matched]) matched + 1 else if (b.toByte() == terminator[0]) 1 else 0
      if (matched == 4) break
      if (header.size() > 16 * 1024) throw IllegalStateException("handshake headers too large")
    }
    val statusLine = header.toString(Charsets.US_ASCII.name()).lineSequence().firstOrNull() ?: ""
    val status = statusLine.split(" ").getOrNull(1)?.toIntOrNull()
    if (status != 101) throw IllegalStateException("handshake failed: $statusLine")
  }

  private fun readLoop(): Pair<Double, String> {
    val stream = input!!
    val fragments = ByteArrayOutputStream()
    while (true) {
      val b0 = stream.read()
      if (b0 < 0) return 1006.0 to ""
      val b1 = stream.read()
      if (b1 < 0) return 1006.0 to ""
      val fin = b0 and 0x80 != 0
      val opcode = b0 and 0x0F
      val masked = b1 and 0x80 != 0
      var len = (b1 and 0x7F).toLong()
      if (len == 126L) {
        len = ((stream.read() shl 8) or stream.read()).toLong()
      } else if (len == 127L) {
        var v = 0L
        repeat(8) { v = (v shl 8) or stream.read().toLong() }
        len = v
      }
      val maskKey = if (masked) ByteArray(4).also { readFully(stream, it) } else null
      val payload = ByteArray(len.toInt())
      readFully(stream, payload)
      if (maskKey != null) {
        for (i in payload.indices) payload[i] = (payload[i].toInt() xor maskKey[i % 4].toInt()).toByte()
      }
      when (opcode) {
        OP_CLOSE -> {
          var code = 1000.0
          var reason = ""
          if (payload.size >= 2) {
            code = ((payload[0].toInt() and 0xFF) shl 8 or (payload[1].toInt() and 0xFF)).toDouble()
            if (payload.size > 2) reason = String(payload, 2, payload.size - 2, Charsets.UTF_8)
          }
          return code to reason
        }
        OP_PING -> {
          val out = output
          if (out != null) synchronized(writeLock) { writeFrame(out, OP_PONG, payload) }
        }
        OP_TEXT, OP_BINARY, OP_CONTINUATION -> {
          fragments.write(payload)
          if (fin) {
            val text = String(fragments.toByteArray(), Charsets.UTF_8)
            fragments.reset()
            onMessageCb?.callAndForget(text)
          }
        }
        else -> Unit // pong and reserved opcodes are ignored
      }
    }
  }

  private fun writeFrame(out: OutputStream, opcode: Int, payload: ByteArray) {
    val maskKey = ByteArray(4).also { random.nextBytes(it) }
    val header = ByteArrayOutputStream()
    header.write(0x80 or opcode)
    val maskBit = 0x80
    when {
      payload.size < 126 -> header.write(maskBit or payload.size)
      payload.size < 65536 -> {
        header.write(maskBit or 126)
        header.write((payload.size shr 8) and 0xFF)
        header.write(payload.size and 0xFF)
      }
      else -> {
        header.write(maskBit or 127)
        val len = payload.size.toLong()
        for (shift in 56 downTo 0 step 8) header.write(((len shr shift) and 0xFF).toInt())
      }
    }
    header.write(maskKey)
    out.write(header.toByteArray())
    val masked = ByteArray(payload.size) { i -> (payload[i].toInt() xor maskKey[i % 4].toInt()).toByte() }
    out.write(masked)
    out.flush()
  }

  private fun readFully(stream: InputStream, buf: ByteArray) {
    var off = 0
    while (off < buf.size) {
      val n = stream.read(buf, off, buf.size - off)
      if (n < 0) throw IllegalStateException("unexpected EOF")
      off += n
    }
  }

  private fun teardownSocket() {
    try {
      socket?.close()
    } catch (_: Exception) {
    }
    socket = null
    input = null
    output = null
    writer?.shutdown()
    writer = null
  }

  private fun fireError(message: String) {
    if (!closedFired.get()) onErrorCb?.callAndForget(message)
  }

  private fun fireClose(code: Double, reason: String) {
    if (closedFired.compareAndSet(false, true)) {
      onCloseCb?.callAndForget(code, reason)
    }
  }

  companion object : HybridWebSocketClientSpec.Companion {
    override fun constructor(): HybridWebSocketClient = HybridWebSocketClient()

    private const val OP_CONTINUATION = 0x0
    private const val OP_TEXT = 0x1
    private const val OP_BINARY = 0x2
    private const val OP_CLOSE = 0x8
    private const val OP_PING = 0x9
    private const val OP_PONG = 0xA
  }
}
