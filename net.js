// ============================================================
// 联机传输层：
// - 极简 MQTT 3.1.1 over WebSocket（三个公共服务器）
// - ntfy 纯 HTTPS 发布/订阅（EventSource 收、SDK fetch 发）
// 都带自动重连与退避，连接断开后自己恢复，不再轻易掉线。
// ============================================================

function backoffMs(retry) {
  return Math.min(1000 * Math.pow(2, retry), 15000);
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
    try {
      ws = new WebSocket(url);
    } catch (err) {
      onError && onError(err);
      scheduleReconnect();
      return;
    }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      const vh = [0, 4, ...enc('MQTT'), 4, 0x02, 0, 30];
      const body = [...vh, ...str(clientId)];
      ws.send(new Uint8Array([0x10, ...varint(body.length), ...body]).buffer);
    };
    ws.onmessage = (ev) => {
      const buf = new Uint8Array(ev.data);
      let i = 0;
      const b0 = buf[i++];
      let mul = 1;
      let rl = 0;
      for (;;) {
        const d = buf[i++];
        rl += (d & 127) * mul;
        if (!(d & 128)) break;
        mul *= 128;
      }
      const kind = b0 & 0xF0;
      if (kind === 0x20) {
        if (buf[i] === 0) {
          alive = true;
          retry = 0;
          onOpen && onOpen();
        } else {
          onError && onError(new Error('MQTT CONNACK ' + buf[i]));
        }
      } else if (kind === 0x30) {
        const qos = (b0 >> 1) & 3;
        const tl = (buf[i] << 8) | buf[i + 1];
        const topic = dec.decode(buf.subarray(i + 2, i + 2 + tl));
        const payload = dec.decode(buf.subarray(i + 2 + tl + (qos > 0 ? 2 : 0)));
        onMessage && onMessage(topic, payload);
      }
    };
    ws.onclose = () => {
      const wasAlive = alive;
      alive = false;
      onClose && onClose();
      if (wasAlive || !manualClose) scheduleReconnect();
    };
    ws.onerror = (e) => onError && onError(e);
  }
  connect();

  return {
    get alive() {
      return alive;
    },
    subscribe(topic) {
      if (!ws || ws.readyState !== 1) return;
      const body = [0, 1, ...str(topic), 0];
      ws.send(new Uint8Array([0x82, ...varint(body.length), ...body]).buffer);
    },
    publish(topic, payload) {
      if (!ws || ws.readyState !== 1) return;
      const body = [...str(topic), ...enc(payload)];
      ws.send(new Uint8Array([0x30, ...varint(body.length), ...body]).buffer);
    },
    ping() {
      if (ws && ws.readyState === 1) ws.send(new Uint8Array([0xC0, 0]).buffer);
    },
    close() {
      manualClose = true;
      clearTimeout(retryTimer);
      try {
        ws && ws.close();
      } catch (err) { /* ignore */ }
    },
  };
}

export function ntfyConnect(topic, { onOpen, onMessage, onError }) {
  let es = null;
  let opened = false;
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
    try {
      es = new EventSource('https://ntfy.sh/' + topic + '/sse');
    } catch (err) {
      onError && onError(err);
      scheduleReconnect();
      return;
    }
    es.onopen = () => {
      retry = 0;
      if (!opened) {
        opened = true;
        onOpen && onOpen();
      }
    };
    es.onmessage = (e) => {
      // ntfy 的 SSE 事件是包装 JSON：真正的消息在 message 字段里
      let data = e.data;
      try {
        const w = JSON.parse(e.data);
        if (w && typeof w.message === 'string') data = w.message;
      } catch (err) { /* 原样传递 */ }
      onMessage && onMessage(topic, data);
    };
    es.onerror = () => {
      // EventSource 通常自动重连；若彻底关闭则手动重建
      if (es && es.readyState === 2) {
        try { es.close(); } catch (err) { /* ignore */ }
        es = null;
        opened = false;
        scheduleReconnect();
      }
    };
  }
  connect();

  return {
    get alive() {
      return opened && !!es && es.readyState === 1;
    },
    publish(t, payload) {
      // Mini App 的 fishapp:// 来源会被 ntfy 拒发；优先走 Fish Pocket SDK
      // 的网络通道（无来源限制），网页版退回普通 fetch。
      const f = (typeof window !== 'undefined' && window.fishpocket && window.fishpocket.net && window.fishpocket.net.fetch)
        ? window.fishpocket.net.fetch
        : fetch;
      try {
        f('https://ntfy.sh/' + topic, { method: 'POST', body: payload }).catch(() => {});
      } catch (err) { /* ignore */ }
    },
    ping() { /* SSE keepalive 自带 */ },
    close() {
      closed = true;
      clearTimeout(retryTimer);
      opened = false;
      try {
        es && es.close();
      } catch (err) { /* ignore */ }
    },
  };
}
