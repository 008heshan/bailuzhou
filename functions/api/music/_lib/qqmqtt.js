/* ============================================================
   QQ 音乐 App 扫码登录通道（MQTT 5 over WebSocket）
   按 DangoMusic 的协议实现：CreateQRCode 出码后，连上
   mu.y.qq.com 的二维码事件通道，订阅 unicast 主题收事件。
   同一张码的事件不会补发，所以调用方必须在整段扫码期间
   一直握着同一条连接（本项目用一次流式请求来持有）。
   ============================================================ */

const MQTT_HOST = 'mu.y.qq.com';
const MQTT_INITIAL_PATH = '/ws/handshake';
const CONNECT_TIMEOUT_MS = 20000;
const PACKET_TIMEOUT_MS = 20000;
const PING_INTERVAL_MS = 25000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const concat = (parts) => {
  let size = 0;
  parts.forEach((part) => { size += part.length; });
  const out = new Uint8Array(size);
  let at = 0;
  parts.forEach((part) => { out.set(part, at); at += part.length; });
  return out;
};

const encodeVarint = (input) => {
  let value = input;
  const bytes = [];
  do {
    let digit = value % 128;
    value = Math.floor(value / 128);
    if (value > 0) digit |= 0x80;
    bytes.push(digit);
  } while (value > 0);
  return Uint8Array.from(bytes);
};

const encodeUtf8 = (value) => {
  const data = encoder.encode(value);
  return concat([Uint8Array.from([data.length >> 8, data.length & 0xff]), data]);
};

const encodeProperties = (authMethod, pairs) => {
  const chunks = [];
  if (authMethod) chunks.push(Uint8Array.from([0x15]), encodeUtf8(authMethod));
  pairs.forEach(([key, value]) => chunks.push(Uint8Array.from([0x26]), encodeUtf8(key), encodeUtf8(value)));
  const data = concat(chunks);
  return concat([encodeVarint(data.length), data]);
};

const wrapPacket = (header, body) => concat([Uint8Array.from([header]), encodeVarint(body.length), body]);

const buildConnectPacket = (clientId, qrcodeId) => wrapPacket(0x10, concat([
  encodeUtf8('MQTT'),
  Uint8Array.from([0x05, 0x02]),
  Uint8Array.from([0x00, 45]),
  encodeProperties('pass', [
    ['tmeAppID', 'qqmusic'],
    ['business', 'management'],
    ['hashTag', qrcodeId],
    ['clientTag', 'management.user'],
    ['userID', qrcodeId],
  ]),
  encodeUtf8(clientId),
]));

const buildSubscribePacket = (qrcodeId) => wrapPacket(0x82, concat([
  Uint8Array.from([0x00, 0x01]),
  encodeProperties(null, [['authorization', 'tmelogin'], ['pubsub', 'unicast']]),
  encodeUtf8('management.qrcode_login/' + qrcodeId),
  Uint8Array.from([0x00]),
]));

const decodeVarint = (buffer, offset) => {
  let multiplier = 1;
  let value = 0;
  for (let i = 0; i < 4; i += 1) {
    if (offset + i >= buffer.length) return null;
    const digit = buffer[offset + i];
    value += (digit & 0x7f) * multiplier;
    if ((digit & 0x80) === 0) return { value, bytes: i + 1 };
    multiplier *= 128;
  }
  throw new Error('mqtt_varint');
};

const readUtf8 = (buffer, offset) => {
  const length = (buffer[offset] << 8) | buffer[offset + 1];
  const start = offset + 2;
  return { value: decoder.decode(buffer.subarray(start, start + length)), next: start + length };
};

const skipProperty = (buffer, offset, id) => {
  if ([0x03, 0x08, 0x12, 0x15, 0x1a, 0x1c, 0x1f].includes(id)) return readUtf8(buffer, offset).next;
  if ([0x13, 0x21, 0x22, 0x23].includes(id)) return offset + 2;
  if ([0x02, 0x11, 0x18, 0x27].includes(id)) return offset + 4;
  if ([0x01, 0x17, 0x19, 0x24, 0x25, 0x28, 0x29, 0x2a].includes(id)) return offset + 1;
  if ([0x09, 0x16].includes(id)) return offset + 2 + ((buffer[offset] << 8) | buffer[offset + 1]);
  if (id === 0x0b) {
    const value = decodeVarint(buffer, offset);
    if (!value) throw new Error('mqtt_property');
    return offset + value.bytes;
  }
  throw new Error('mqtt_property_unknown');
};

const parseProperties = (buffer, offset) => {
  const length = decodeVarint(buffer, offset);
  if (!length) throw new Error('mqtt_properties');
  let cursor = offset + length.bytes;
  const end = cursor + length.value;
  const user = {};
  const values = { user };
  while (cursor < end) {
    const id = buffer[cursor];
    cursor += 1;
    if (id === 0x26) {
      const key = readUtf8(buffer, cursor);
      const value = readUtf8(buffer, key.next);
      user[key.value] = value.value;
      cursor = value.next;
    } else if (id === 0x1c) {
      const value = readUtf8(buffer, cursor);
      values.server = value.value;
      cursor = value.next;
    } else {
      cursor = skipProperty(buffer, cursor, id);
    }
  }
  return { values, next: end };
};

const splitPackets = (buffer) => {
  const packets = [];
  let cursor = 0;
  while (cursor < buffer.length) {
    const remaining = decodeVarint(buffer, cursor + 1);
    if (!remaining) break;
    const end = cursor + 1 + remaining.bytes + remaining.value;
    if (end > buffer.length) break;
    packets.push(buffer.subarray(cursor, end));
    cursor = end;
  }
  return { packets, rest: buffer.subarray(cursor) };
};

const parseConnack = (packet) => {
  const remaining = decodeVarint(packet, 1);
  if (!remaining) throw new Error('mqtt_connack');
  const offset = 1 + remaining.bytes;
  return { reason: packet[offset + 1], ...parseProperties(packet, offset + 2).values };
};

const parsePublish = (packet) => {
  const remaining = decodeVarint(packet, 1);
  if (!remaining) throw new Error('mqtt_publish');
  let cursor = 1 + remaining.bytes;
  const topic = readUtf8(packet, cursor);
  cursor = topic.next;
  if (((packet[0] >> 1) & 0x03) > 0) cursor += 2;
  const properties = parseProperties(packet, cursor);
  const raw = decoder.decode(packet.subarray(properties.next));
  let payload = null;
  if (raw) {
    try { payload = JSON.parse(raw); } catch (e) { payload = null; }
  }
  return { topic: topic.value, type: String(properties.values.user.type || ''), payload };
};

const toBytes = (value) => {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return null;
};

/* 一条连接可能先收到 0x9c/0x9d 的 broker 重定向，再在新路径上握手 */
const openSocket = (url, handlers) => new Promise((resolve, reject) => {
  let opened = false;
  let socket;
  try {
    socket = new WebSocket(url, 'mqtt');
  } catch (e) {
    reject(e);
    return;
  }
  try { socket.binaryType = 'arraybuffer'; } catch (e) { /* 运行时默认就是 arraybuffer */ }
  const timer = setTimeout(() => {
    try { socket.close(); } catch (e) { /* 已关闭 */ }
    reject(new Error('mqtt_handshake_timeout'));
  }, CONNECT_TIMEOUT_MS);

  socket.addEventListener('open', () => {
    opened = true;
    clearTimeout(timer);
    resolve({
      send: (bytes) => {
        const copy = new Uint8Array(bytes.length);
        copy.set(bytes);
        socket.send(copy.buffer);
      },
      close: () => {
        try { socket.close(); } catch (e) { /* 已关闭 */ }
      },
    });
  });
  socket.addEventListener('message', (event) => {
    const data = event && event.data;
    if (data && typeof data.arrayBuffer === 'function') {
      data.arrayBuffer().then((buffer) => handlers.message(new Uint8Array(buffer))).catch(() => {});
      return;
    }
    const bytes = toBytes(data);
    if (bytes) handlers.message(bytes);
  });
  socket.addEventListener('error', () => {
    clearTimeout(timer);
    if (opened) handlers.error();
    else reject(new Error('mqtt_socket_error'));
  });
  socket.addEventListener('close', () => {
    clearTimeout(timer);
    if (opened) handlers.close();
    else reject(new Error('mqtt_socket_closed'));
  });
});

const createPacketQueue = () => {
  let buffered = new Uint8Array(0);
  const packets = [];
  const waiters = [];
  let terminal = null;

  const settle = () => {
    while (waiters.length && packets.length) {
      waiters.shift().resolve(packets.shift());
    }
    while (terminal && waiters.length) {
      waiters.shift().reject(terminal);
    }
  };

  const handlers = {
    message: (bytes) => {
      const merged = concat([buffered, bytes]);
      const split = splitPackets(merged);
      buffered = split.rest;
      if (split.packets.length) {
        packets.push(...split.packets);
        settle();
      }
    },
    error: () => {
      terminal = new Error('mqtt_socket_error');
      settle();
    },
    close: () => {
      terminal = new Error('mqtt_socket_closed');
      settle();
    },
  };

  const next = (timeoutMs) => {
    if (packets.length) return Promise.resolve(packets.shift());
    if (terminal) return Promise.reject(terminal);
    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject };
      waiters.push(waiter);
      const timer = setTimeout(() => {
        const index = waiters.indexOf(waiter);
        if (index >= 0) waiters.splice(index, 1);
        reject(new Error('mqtt_packet_timeout'));
      }, timeoutMs);
      waiter.resolve = (packet) => {
        clearTimeout(timer);
        resolve(packet);
      };
      waiter.reject = (error) => {
        clearTimeout(timer);
        reject(error);
      };
    });
  };

  return { handlers, next };
};

const redirectPath = (path, reference) => {
  const parts = path.replace(/\/$/, '').split('/');
  if (parts[parts.length - 1].includes(':')) parts[parts.length - 1] = reference;
  else parts.push(reference);
  return parts.join('/');
};

const connectMqtt = async (qrcodeId) => {
  let path = MQTT_INITIAL_PATH;
  for (let redirects = 0; redirects <= 3; redirects += 1) {
    const queue = createPacketQueue();
    const socket = await openSocket('wss://' + MQTT_HOST + path, queue.handlers);
    socket.send(buildConnectPacket(String(Date.now()) + String(Math.floor(Math.random() * 9000)), qrcodeId));
    const connack = parseConnack(await queue.next(PACKET_TIMEOUT_MS));
    if (connack.reason === 0) return { socket, queue };
    socket.close();
    if ((connack.reason === 0x9c || connack.reason === 0x9d) && connack.server && redirects < 3) {
      path = redirectPath(path, connack.server);
      continue;
    }
    throw new Error('mqtt_connack_' + connack.reason.toString(16));
  }
  throw new Error('mqtt_redirect_limit');
};

const subscribe = async (qrcodeId, socket, queue, onEvent) => {
  socket.send(buildSubscribePacket(qrcodeId));
  for (;;) {
    const packet = await queue.next(PACKET_TIMEOUT_MS);
    const type = packet[0] >> 4;
    if (type === 9) {
      const reason = packet[packet.length - 1] ?? 0x80;
      if (reason >= 0x80) throw new Error('mqtt_suback_' + reason.toString(16));
      return;
    }
    if (type === 3) onEvent(parsePublish(packet));
  }
};

/**
 * 订阅一张二维码的事件通道。
 * ready 在 SUBACK 之后才 resolve：订阅建立前被扫掉的事件不会补发。
 * 返回 { ready, done, close }，done 在连接结束/超时后 settle，不会向外抛。
 */
export const createQqQrListener = (qrcodeId, onEvent, timeoutMs) => {
  let socket = null;
  let closed = false;
  let resolveReady;
  let rejectReady;
  const ready = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });

  const done = (async () => {
    let ping = 0;
    try {
      const connection = await connectMqtt(qrcodeId);
      socket = connection.socket;
      const queue = connection.queue;
      ping = setInterval(() => {
        if (closed) return;
        try { socket.send(Uint8Array.from([0xc0, 0x00])); } catch (e) { closed = true; }
      }, PING_INTERVAL_MS);
      await subscribe(qrcodeId, socket, queue, onEvent);
      if (closed) return;
      resolveReady();
      const deadline = Date.now() + Math.max(0, timeoutMs);
      while (!closed && Date.now() < deadline) {
        let packet;
        try {
          packet = await queue.next(Math.min(1000, Math.max(1, deadline - Date.now())));
        } catch (e) {
          if (e && e.message === 'mqtt_packet_timeout') continue;
          break;
        }
        if (packet[0] >> 4 !== 3) continue;
        const event = parsePublish(packet);
        onEvent(event);
        if (['cookies', 'canceled', 'timeout', 'loginFailed'].includes(event.type)) break;
      }
    } catch (e) {
      if (!closed) {
        try { rejectReady(e); } catch (err) { /* 已经 resolve */ }
      }
    } finally {
      closed = true;
      clearInterval(ping);
      try { socket?.close(); } catch (e) { /* 已关闭 */ }
    }
  })();
  done.catch(() => {});

  return {
    ready,
    done,
    close: () => {
      closed = true;
      try { socket?.close(); } catch (e) { /* 已关闭 */ }
    },
  };
};
