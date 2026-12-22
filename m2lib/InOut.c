static unsigned char Done_, termCH_;
static char ob[200], ib[258]; static int on, ip, in, ifd, ofd = 1, eof, pk;
fl() { char *p; int n; p = ob; while (on > 0) { n = write(ofd, p, on); if (n <= 0) break; p += n; on -= n; } on = 0; }
Write_(c) { if (c == 13) { ob[on++] = 13; writeln_(); return; } ob[on++] = c; if (on >= 198) fl(); }
writeln_() { int i; for (i = 0; i < on - 1; i++) if (ob[i] == 13) { fl(); return; } writeln(ofd, ob, on); on = 0; }
WriteLn_() { Write_(13); }
WriteString_(s, h) char *s; unsigned h; { unsigned i; for (i = 0; i <= h && s[i]; i++) Write_(s[i] & 255); }
static num(v, n, b, neg) unsigned long v; { char t[14]; int i, d; i = 0; do { d = v % b; t[i++] = d < 10 ? d + '0' : d + 55; } while (v /= b); if (neg) t[i++] = '-'; while (n-- > i) Write_(' '); while (i) Write_(t[--i]); }
WriteInt_(x, n) { num(x < 0 ? -(long)x : (long)x, n, 10, x < 0); }
WriteCard_(x, n) unsigned x; { num((long)x, n, 10, 0); }
WriteLong_(x, n) long x; { num(x < 0 ? -x : x, n, 10, x < 0); }
WriteOct_(x, n) unsigned x; { num((long)x, n, 8, 0); }
WriteHex_(x, n) unsigned x; { num((long)x, n, 16, 0); }
static get()
{
    int n;
    if (pk) { n = pk; pk = 0; return n; }
    if (ip >= in) {
        fl();
        if (eof || (n = readln(ifd, ib, 256)) <= 0) { eof = 1; Done_ = 0; termCH_ = 0; return 0; }
        in = n; ip = 0;
    }
    return ib[ip++] & 255;
}
Read_(p) unsigned char *p; { *p = get(); termCH_ = *p; Done_ = !eof || *p; }
static skip() { int c; while ((c = get()) == ' ' || c == 13 || c == 9); return c; }
ReadString_(s, h) char *s; unsigned h;
{ unsigned i; int c; Done_ = 1; c = skip(); for (i = 0; c > ' '; c = get()) if (i <= h) s[i++] = c; if (i <= h) s[i] = 0; termCH_ = c; Done_ = i > 0; }
ReadLine_(s, h) char *s; unsigned h;
{ unsigned i; int c; Done_ = 1; for (i = 0; (c = get()) && c != 13;) if (i <= h) s[i++] = c; if (i <= h) s[i] = 0; termCH_ = c; Done_ = c != 0; }
static long rn(sg) { long v; int c, m, d; m = d = 0; v = 0; Done_ = 1; c = skip(); if (sg && c == '-') { m = 1; c = get(); } else if (c == '+') c = get(); while (c >= '0' && c <= '9') { v = v * 10 + c - '0'; d = 1; c = get(); } termCH_ = c; if (c > ' ' || c == 13) pk = c == 13 ? 0 : c; Done_ = d; return m ? -v : v; }
ReadInt_(p) int *p; { long v; v = rn(1); if (v > 32767 || v < -32768) Done_ = 0; if (Done_) *p = v; }
ReadCard_(p) unsigned *p; { long v; v = rn(0); if (v > 65535) Done_ = 0; if (Done_) *p = v; }
ReadLong_(p) long *p; { long v; v = rn(1); if (Done_) *p = v; }
static ask(q, e, h, b) char *q, *e, *b; unsigned h; { int i, d; for (i = 0; q[i]; i++) Write_(q[i]); fl(); ip = in = 0; ReadString_(b, 60); d = 0; for (i = 0; b[i]; i++) if (b[i] == '.') d = 1; if (i && !d && e[0]) { if (e[0] != '.') b[i++] = '.'; for (d = 0; d <= h && e[d]; d++) b[i++] = e[d]; b[i] = 0; } }
OpenInput_(e, h) char *e; { char b[80]; int f; CloseInput_(); ask("in> ", e, h, b); f = open(b, 1); Done_ = f >= 0; if (f >= 0) ifd = f; }
OpenOutput_(e, h) char *e; { char b[80]; int f; CloseOutput_(); ask("out> ", e, h, b); f = creat(b, 3); Done_ = f >= 0; if (f >= 0) ofd = f; }
CloseInput_() { if (ifd) close(ifd); ifd = ip = in = eof = pk = 0; }
CloseOutput_() { fl(); if (ofd != 1) close(ofd); ofd = 1; }
_m2body() { long _pv(), a; Done_ = 1; ofd = 1; a = _pv(fl); _pcI(_m2gv(), 2, (int)(a >> 16), (int)a, 0); }
