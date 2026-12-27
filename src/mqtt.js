// Tiny MQTT 3.1.1 client (QoS 0 only) over WebSocket. Used as a backup relay when two phones cannot connect directly.
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, head, payload) {
  const n = head.length + (payload ? payload.length : 0), len = [];
  let x = n;
  do { let d = x & 127; x >>= 7; if (x) d |= 128; len.push(d); } while (x);
  const out = new Uint8Array(1 + len.length + n);
  out[0] = type; out.set(len, 1); out.set(head, 1 + len.length);
  if (payload) out.set(payload, 1 + len.length + head.length);
  return out;
}

export function mqttConnect(url, { topics, onMessage, onClose, timeout = 12000 }) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    let buf = new Uint8Array(0), ready = false, closed = false, ping;
    const timer = setTimeout(() => { reject(new Error('timeout')); ws.close(); }, timeout);
    const api = {
      publish(topic, bytes) { if (ws.readyState === 1) ws.send(packet(0x30, str(topic), bytes)); },
      get buffered() { return ws.bufferedAmount; },
      close() { closed = true; clearInterval(ping); try { ws.send(packet(0xe0, [])); } catch {} ws.close(); },
    };
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('gb' + Math.random().toString(36).slice(2, 14))]));
    ws.onerror = () => { clearTimeout(timer); reject(new Error('socket')); };
    ws.onclose = () => { clearTimeout(timer); clearInterval(ping); if (ready && !closed) onClose?.(); else reject(new Error('closed')); };
    ws.onmessage = e => {
      const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length);
      all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) {
        if (buf.length < 2) return;
        let len = 0, mul = 1, i = 1, d;
        do { if (i >= buf.length) return; d = buf[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.slice(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) {
          if (body[1] !== 0) { reject(new Error('refused')); ws.close(); return; }
          ws.send(packet(0x82, [0, 1, ...topics.flatMap(t => [...str(t), 0])]));
        } else if (type === 9) {
          clearTimeout(timer); ready = true;
          ping = setInterval(() => ws.readyState === 1 && ws.send(packet(0xc0, [])), 20000);
          resolve(api);
        } else if (type === 3) {
          const tl = (body[0] << 8) | body[1];
          onMessage(dec.decode(body.subarray(2, 2 + tl)), body.subarray(2 + tl));
        }
      }
    };
  });
}
