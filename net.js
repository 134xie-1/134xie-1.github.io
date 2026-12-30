// ============================================================
// 联机传输层：
// - 极简 MQTT 3.1.1 over WebSocket（三个公共服务器）
// - ntfy 纯 HTTPS 发布/订阅（EventSource 收、SDK fetch 发）
// 都带自动重连与退避；握手超时 / 断线会自动重试，不容易掉线。
// ============================================================

function backoffMs(retry) {
  return Math.min(1000 * Math.pow(2, retry), 12000);
}

export function mqttConnect(url, { onOpen, onMessage, onClose, onError }) {
  let ws = null;
  let alive = false;
  let manualClose = false;
  let retry = 0;
  let retryTimer = 0;
  const clientId = 'dsh' + Math.random().toString(36).slice(2, 12);
  const enc = (s) => new TextEncoder().encode(s);
  const dec = new TextDecoder();

  function varint(n) {
    const b = [];
    do {
      let d = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) d |= 0x80;
      b.push(d);
    } while (n > 0);
    return b;
  }
  function str(s) {
    const u = enc(s);
    return [...varint(u.length), ...u];
  }

  function scheduleReconnect() {
    if (manualClose) return;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, backoffMs(retry++));
  }

  function connect() {
    if (manualClose) return;
    let sock;
    try {
      sock = new WebSocket(url);
    } catch (err) {
      onError && onError(err);
      scheduleReconnect();
      return;
    }
    ws = sock;
    alive = false;
    let hsTimer = 0;
    try { sock.binaryType = 'arraybuffer'; } catch (err) { /* ignore */ }

    sock.onopen = () => {
      if (sock !== ws) return;
      try {
        const vh = [0, 4, ...enc('MQTT'), 4, 0x02, 0, 30];
        const body = [...vh, ...str(clientId)];
        sock.send(new Uint8Array([0x10, ...varint(body.length), ...body]).buffer);
      } catch (err) {
        try { sock.close(); } catch (e) { /* ignore */ }
        return;
      }
      clearTimeout(hsTimer);
      // 8 秒还没收到 CONNACK（服务器卡住/半开连接）就关掉重连
      hsTimer = setTimeout(() => {
        if (sock === ws && !alive) {
          try { sock.close(); } catch (err) { /* ignore */ }
        }
      }, 8000);
    };

    sock.onmessage = (ev) => {
      if (sock !== ws) return;
      let buf;
      try { buf = new Uint8Array(ev.data); } catch (err) { return; }
      let i = 0;
      const b0 = buf[i++];
      let mul = 1;
      let rl = 0;
      for (;;) {
        if (i >= buf.length) return;
        const d = buf[i++];
        rl += (d & 127) * mul;
        if (!(d & 128)) break;
        mul *= 128;
        if (i > 4) return;
      }
      const kind = b0 & 0xF0;
      if (kind === 0x20) {
        if (buf[i] === 0) {
          clearTimeout(hsTimer);
          alive = true;
          retry = 0;
          onOpen && onOpen();
        } else {
          onError && onError(new Error('MQTT CONNACK ' + buf[i]));
          try { sock.close(); } catch (err) { /* ignore */ }
        }
      } else if (kind === 0x30) {
        const qos = (b0 >> 1) & 3;
        if (i + 1 >= buf.length) return;
        const tl = (buf[i] << 8) | buf[i + 1];
        const topic = dec.decode(buf.subarray(i + 2, i + 2 + tl));
        const payload = dec.decode(buf.subarray(i + 2 + tl + (qos > 0 ? 2 : 0)));
        onMessage && onMessage(topic, payload);
      }
    };

    sock.onclose = () => {
      if (sock !== ws) return;
      clearTimeout(hsTimer);
      const wasAlive = alive;
      alive = false;
      onClose && onClose();
      if (wasAlive || !manualClose) scheduleReconnect();
    };
    sock.onerror = (e) => {
      if (sock === ws) onError && onError(e);
    };
  }
  connect();

  return {
    get alive() {
      return alive && !!ws && ws.readyState === 1;
    },
    subscribe(topic) {
      if (!ws || ws.readyState !== 1) return;
      try {
        const body = [0, 1, ...str(topic), 0];
        ws.send(new Uint8Array([0x82, ...varint(body.length), ...body]).buffer);
      } catch (err) { /* ignore */ }
    },
    publish(topic, payload) {
      if (!ws || ws.readyState !== 1) return false;
      try {
        const body = [...str(topic), ...enc(payload)];
        ws.send(new Uint8Array([0x30, ...varint(body.length), ...body]).buffer);
        return true;
      } catch (err) {
        return false;
      }
    },
    ping() {
      if (ws && ws.readyState === 1) {
        try { ws.send(new Uint8Array([0xC0, 0]).buffer); } catch (err) { /* ignore */ }
      }
    },
    close() {
      manualClose = true;
      clearTimeout(retryTimer);
      alive = false;
      const old = ws;
      ws = null;
      try { old && old.close(); } catch (err) { /* ignore */ }
    },
  };
}

export function ntfyConnect(topic, { onOpen, onMessage, onError, onClose }) {
  let es = null;
  let isOpen = false;
  let closed = false;
  let retry = 0;
  let retryTimer = 0;

  function scheduleReconnect() {
    if (closed) return;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, backoffMs(retry++));
  }

  function connect() {
    if (closed) return;
    let src;
    try {
      src = new EventSource('https://ntfy.sh/' + topic + '/sse');
    } catch (err) {
      onError && onError(err);
      scheduleReconnect();
      return;
    }
    es = src;
    src.onopen = () => {
      if (src !== es) return;
      retry = 0;
      isOpen = true;
      onOpen && onOpen();
    };
    src.onmessage = (e) => {
      if (src !== es) return;
      // ntfy 的 SSE 事件是包装 JSON：真正的消息在 message 字段里
      let data = e.data;
      try {
        const w = JSON.parse(e.data);
        if (w && typeof w.message === 'string') data = w.message;
      } catch (err) { /* 原样传递 */ }
      onMessage && onMessage(topic, data);
    };
    src.onerror = () => {
      if (src !== es) return;
      if (isOpen) {
        isOpen = false;
        onClose && onClose();
      }
      // EventSource 在连接中(0)会自动重连；彻底关闭(2)时手动重建
      if (src.readyState === 2) {
        try { src.close(); } catch (err) { /* ignore */ }
        if (src === es) es = null;
        scheduleReconnect();
      }
    };
  }
  connect();

  return {
    get alive() {
      return isOpen && !!es && es.readyState === 1;
    },
    publish(t, payload) {
      // Mini App 的 fishapp:// 来源会被 ntfy 拒发；优先走 Fish Pocket SDK
      // 的网络通道（无来源限制），网页版退回普通 fetch。
      const f = (typeof window !== 'undefined' && window.fishpocket && window.fishpocket.net && window.fishpocket.net.fetch)
        ? window.fishpocket.net.fetch
        : fetch;
      try {
        const r = f('https://ntfy.sh/' + (t || topic), { method: 'POST', body: payload });
        if (r && r.catch) r.catch(() => {});
        return true;
      } catch (err) {
        return false;
      }
    },
    ping() { /* SSE keepalive 自带 */ },
    close() {
      closed = true;
      clearTimeout(retryTimer);
      isOpen = false;
      const old = es;
      es = null;
      try { old && old.close(); } catch (err) { /* ignore */ }
    },
  };
}

// 同设备多标签页 / 同一浏览器：用 BroadcastChannel 即时互通，不经过网络
export function localConnect(topic, { onOpen, onMessage, onError, onClose }) {
  let ch = null;
  let opened = false;
  let closed = false;
  try {
    if (typeof BroadcastChannel !== 'undefined') ch = new BroadcastChannel('dsh-isle-' + topic);
  } catch (err) {
    ch = null;
  }
  if (!ch) {
    onError && onError(new Error('BroadcastChannel unavailable'));
    return {
      get alive() { return false; },
      subscribe() {},
      publish() { return false; },
      ping() {},
      close() {},
    };
  }
  ch.onmessage = (ev) => {
    if (closed) return;
    const d = ev && ev.data;
    if (d && typeof d.payload === 'string') onMessage && onMessage(topic, d.payload);
  };
  setTimeout(() => {
    if (closed) return;
    opened = true;
    onOpen && onOpen();
  }, 0);
  return {
    get alive() { return opened && !closed; },
    subscribe() {},
    publish(t, payload) {
      if (closed) return false;
      try { ch.postMessage({ topic: t, payload }); return true; } catch (err) { return false; }
    },
    ping() {},
    close() {
      if (closed) return;
      closed = true;
      opened = false;
      try { ch.close(); } catch (err) { /* ignore */ }
      onClose && onClose();
    },
  };
}
