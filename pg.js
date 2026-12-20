/* عميل PostgreSQL بسيط بلا مكتبات: اتصال واحد، استعلامات متسلسلة، مصادقة SCRAM-SHA-256/md5/clear.
   الاستخدام: const pg = new PG(url); await pg.query('select $1::int as a', [1]) -> { rows: [{a:'1'}] } (كل القيم نصوص) */
const net = require('net'), crypto = require('crypto');

class PG {
  constructor(url) {
    const u = new URL(url);
    this.o = { host: u.hostname, port: +u.port || 5432, user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), db: decodeURIComponent(u.pathname.slice(1)) };
    this.sock = null; this.buf = Buffer.alloc(0); this.cur = null; this.tail = Promise.resolve(); this.ready = null;
  }
  /* ---- إطار الرسائل ---- */
  static msg(type, body) { const h = Buffer.alloc(5 + (type ? 0 : -1)); const b = body || Buffer.alloc(0); if (type) { h.write(type, 0, 'latin1'); h.writeInt32BE(b.length + 4, 1); return Buffer.concat([h, b]); } const x = Buffer.alloc(4); x.writeInt32BE(b.length + 4); return Buffer.concat([x, b]); }
  static cstr(s) { return Buffer.concat([Buffer.from(String(s), 'utf8'), Buffer.from([0])]); }
  static i32(n) { const b = Buffer.alloc(4); b.writeInt32BE(n); return b; }
  static i16(n) { const b = Buffer.alloc(2); b.writeInt16BE(n); return b; }

  _connect() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      const s = this.sock = net.connect(this.o.port, this.o.host); this.buf = Buffer.alloc(0); this.cur = { resolve, reject, startup: true, rows: [], cols: null, err: null };
      s.setKeepAlive(true, 20000); s.setNoDelay(true);
      s.on('connect', () => s.write(PG.msg(null, Buffer.concat([PG.i32(196608), PG.cstr('user'), PG.cstr(this.o.user), PG.cstr('database'), PG.cstr(this.o.db), PG.cstr('client_encoding'), PG.cstr('UTF8'), Buffer.from([0])]))));
      s.on('data', d => { this.buf = Buffer.concat([this.buf, d]); try { this._drain(); } catch (e) { this._fail(e); } });
      s.on('error', e => this._fail(e));
      s.on('close', () => this._fail(new Error('pg: connection closed')));
    });
    return this.ready;
  }
  _fail(e) {
    const c = this.cur; this.cur = null; this.ready = null; if (this.sock) { try { this.sock.destroy(); } catch (x) { } this.sock = null; }
    if (c) c.reject(e);
  }
  _drain() {
    while (this.buf.length >= 5) {
      const t = String.fromCharCode(this.buf[0]), n = this.buf.readInt32BE(1); if (this.buf.length < n + 1) return;
      const p = this.buf.subarray(5, n + 1); this.buf = this.buf.subarray(n + 1); this._on(t, p);
    }
  }
  _send(type, body) { this.sock.write(PG.msg(type, body)); }
  _on(t, p) {
    const c = this.cur; if (!c) return;
    if (t === 'R') {
      const code = p.readInt32BE(0);
      if (code === 0) return;
      if (code === 3) return this._send('p', PG.cstr(this.o.password));
      if (code === 5) { const md = x => crypto.createHash('md5').update(x).digest('hex'); return this._send('p', PG.cstr('md5' + md(Buffer.concat([Buffer.from(md(this.o.password + this.o.user)), p.subarray(4, 8)])))); }
      if (code === 10) { // SASL
        this.nonce = crypto.randomBytes(18).toString('base64'); this.cfb = 'n=*,r=' + this.nonce;
        const first = Buffer.from('n,,' + this.cfb); return this._send('p', Buffer.concat([PG.cstr('SCRAM-SHA-256'), PG.i32(first.length), first]));
      }
      if (code === 11) {
        const sf = p.subarray(4).toString(), a = Object.fromEntries(sf.split(',').map(x => [x[0], x.slice(2)]));
        if (!a.r.startsWith(this.nonce)) throw new Error('pg: bad nonce');
        const salted = crypto.pbkdf2Sync(this.o.password, Buffer.from(a.s, 'base64'), +a.i, 32, 'sha256'), hm = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
        const ck = hm(salted, 'Client Key'), sk = crypto.createHash('sha256').update(ck).digest(), cfw = 'c=biws,r=' + a.r, am = this.cfb + ',' + sf + ',' + cfw, sig = hm(sk, am);
        const proof = Buffer.from(ck.map((b, i) => b ^ sig[i])).toString('base64'); this.serverSig = hm(hm(salted, 'Server Key'), am).toString('base64');
        return this._send('p', Buffer.from(cfw + ',p=' + proof));
      }
      if (code === 12) { if (p.subarray(4).toString() !== 'v=' + this.serverSig) throw new Error('pg: bad server signature'); return; }
      throw new Error('pg: unsupported auth ' + code);
    }
    if (t === 'T') { let o = 2; c.cols = []; for (let i = 0, n = p.readInt16BE(0); i < n; i++) { const e = p.indexOf(0, o); c.cols.push(p.toString('utf8', o, e)); o = e + 19; } return; }
    if (t === 'D') {
      let o = 2; const r = {}; for (let i = 0, n = p.readInt16BE(0); i < n; i++) { const l = p.readInt32BE(o); o += 4; if (l < 0) r[c.cols[i]] = null; else { r[c.cols[i]] = p.toString('utf8', o, o + l); o += l; } } return c.rows.push(r);
    }
    if (t === 'E') { const f = {}; let o = 0; while (p[o]) { const e = p.indexOf(0, o + 1); f[String.fromCharCode(p[o])] = p.toString('utf8', o + 1, e); o = e + 1; } c.err = new Error('pg: ' + f.M + (f.D ? ' (' + f.D + ')' : '')); c.err.code = f.C; if (c.startup) this._fail(c.err); return; }
    if (t === 'Z') { this.cur = null; return c.err ? c.reject(c.err) : c.resolve(c.startup ? undefined : { rows: c.rows }); }
  }
  _run(frames) {
    return new Promise((resolve, reject) => { this.cur = { resolve, reject, rows: [], cols: null, err: null }; this.sock.write(Buffer.concat(frames)); });
  }
  /* استعلام متسلسل. params: نصوص/أرقام/null (النوع يُستنتج من العمود: jsonb, bytea بصيغة '\\x..' ...) */
  query(text, params) {
    const job = this.tail.then(async () => {
      await this._connect();
      if (!params || !params.length) return this._run([PG.msg('Q', PG.cstr(text))]);
      const bind = [PG.cstr(''), PG.cstr(''), PG.i16(0), PG.i16(params.length)];
      for (const v of params) { if (v == null) bind.push(PG.i32(-1)); else { const b = Buffer.from(String(v), 'utf8'); bind.push(PG.i32(b.length), b); } }
      bind.push(PG.i16(0));
      return this._run([PG.msg('P', Buffer.concat([PG.cstr(''), PG.cstr(text), PG.i16(0)])), PG.msg('B', Buffer.concat(bind)), PG.msg('D', Buffer.concat([Buffer.from('P'), PG.cstr('')])), PG.msg('E', Buffer.concat([PG.cstr(''), PG.i32(0)])), PG.msg('S')]);
    });
    this.tail = job.catch(() => { });
    return job;
  }
  close() { if (this.sock) { try { this.sock.end(PG.msg('X')); } catch (e) { } } this.ready = null; this.sock = null; }
}
module.exports = PG;
