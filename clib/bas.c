/* BASIC09 の実行時ライブラリ。文字列は FFH で終わる (いっぱいなら終わりの印なし) */
#include <os9.h>
#include <math.h>
extern int errno;
double _tens(); char *_fcvt(); char *_szs(), *_sv(), *_smid(), *_zs();
static int _bad();
double _int();
struct _frm { struct _frm *up; int pi; int (*d)(); int *eh; char *sb; int (*rs)(); };
struct _frm *_fr;
extern char *_pnm[];
extern int _bid, _dbg, _pent();
int _eno, _ln, _tr, _stp, _brk, _isub, *_eh, _ejb[3], *_xsp, (*_xent)();
char _ss[1500], *_ssp;
char _ob[600]; int _op, _oc, _opn;
char _ib[260], *_ip; int _im;
int _dga;
double _dvr; int _dvi, _dvt; char *_dvs;
char *_dbs; int _dbn;
static double _rndv;
/* ----- 出力 ----- */
_bf() { char *p; int n; p = _ob; while (_op > 0) { if ((n = write(_opn, p, _op)) <= 0) { _op = 0; _err(errno); } p += n; _op -= n; } _op = 0; }
_pp(n) { if (_op) _bf(); if (n != _opn) { _opn = n; _oc = 0; } }
_p1() { _pp(1); }
_plit(s) char *s; { _pp(1); _pS(s); _pn(); }
_pc(c) { if (_op >= 598) _err(80); _ob[_op++] = c; _oc++; }
_pn()
{
    register char *p; int i;
    _oc = 0;
    p = _ob;
    for (i = 0; i < _op; i++) if (p[i] == 13) { _bf(); break; }
    _ob[_op++] = 13;
    i = _op; _op = 0;
    if (writeln(_opn, _ob, i) < 0) _err(errno);
}
_pst(s) register char *s; { while (*s) _pc(*s++); }
_pS(s) register char *s; { while (*s != -1) _pc(*s++); }
_pI(n) { char b[8]; _itoa(n, b); _pst(b); }
_pL(n) { _pst(n ? "True" : "False"); }
_pR(v) double v; { char b[24]; _rtoa(v, b); _pst(b); }
_pz() { do _pc(' '); while (_oc & 15); }
_pt(n) { if (n < 1 || n > 255) _err(67); while (_oc < n - 1) _pc(' '); }
_pw() { _pc(0); }
_itoa(n, b) register char *b;
{
    register unsigned u; char t[6]; int i;
    u = n; if (n < 0) { *b++ = '-'; u = -n; }
    i = 0; do t[i++] = u % 10 + '0'; while (u /= 10);
    while (i) *b++ = t[--i];
    *b = 0;
}
_rtoa(v, b) double v; register char *b;
{
    char d[12]; int e, n, i;
    if (v < 0.0) { *b++ = '-'; v = -v; }
    if (v == 0.0) { *b++ = '0'; *b++ = '.'; *b = 0; return; }
    e = _digs(v, 9, d);
    n = 9; while (n > 1 && d[n - 1] == '0') n--;
    if (e >= 0 && e < 9) {
        for (i = 0; i <= e; i++) *b++ = i < n ? d[i] : '0';
        *b++ = '.';
        for (; i < n; i++) *b++ = d[i];
    } else if (e < 0 && n - e <= 10) {
        *b++ = '.'; for (i = -1; i > e; i--) *b++ = '0';
        for (i = 0; i < n; i++) *b++ = d[i];
    } else {
        *b++ = d[0]; *b++ = '.'; for (i = 1; i < n; i++) *b++ = d[i];
        *b++ = 'E'; if (e < 0) { *b++ = '-'; e = -e; } else *b++ = '+';
        *b++ = e / 10 + '0'; *b++ = e % 10 + '0';
    }
    *b = 0;
}
/* ----- エラー ----- */
#ifdef B09MSG
static char *_msg[] = {
"14 Bad path","16 Bad number","32 Memory full","43 Unknown procedure","45 Divide by zero","46 Type mismatch","47 String stack overflow","50 Floating overflow","52 Value out of range",
"53 Subroutine stack overflow","54 RETURN without GOSUB","55 Subscript out of range","56 Parameter error","57 Stack overflow","58 I/O type mismatch","59 Bad numeric input","61 Bad input format",
"62 USING repeat error","63 USING syntax error","67 Illegal argument","78 Seek out of range","79 No DATA","80 Print line too long",
"200 Path table full","203 Bad mode","211 End of file","214 No permission","215 Bad path name","216 File not found","218 File already exists","221 Module not found","246 Device not ready","248 Disk full",0};
#endif
_o(s) char *s; { write(1, s, strlen(s)); }
_onl() { writeln(1, "\n", 1); }
_emsg(n)
{
    char b[8]; char **p; int i;
    _onl(); _o("ERROR #"); _itoa(n, b); for (i = strlen(b); i < 3; i++) _o("0"); _o(b);
#ifdef B09MSG
    for (p = _msg; *p; p++) if (atoi(*p) == n) { _o(" -"); _o(index(*p, ' ')); }
#endif
    _onl();
}
_err(n)
{
    _eno = n; _op = 0; _oc = 0; _opn = 1;
    if (_eh) { longjmp(_eh, 1); }
#ifdef B09DBG
    _emsg(n); _dsrc(); _debug(1);
#else
    {
        if (_isub) longjmp(_ejb, n);
        _emsg(n); _o("in "); _o(_pnm[_fr->pi]); _onl();
    }
#endif
    _exit(n);
}
_ERR() { int n; n = _eno; _eno = 0; return n; }
_bsig(s) { if (s == 2) _exit(2); _brk = _tr = 1; }
#ifdef B09DBG
/* ----- デバッグ。文の文字はページ側が覚えている ----- */
_dcmd(k, s) register char *s;
{
    char pd[96], b[8]; struct registers r; int i; register char *p;
    r.rg_a = getpid(); r.rg_x = pd; _os9(F_GPRDSC, &r);
    _dput(k); for (i = 40; i < 48; i++) _dput(pd[i]);
    p = b; _itoa(_bid, b); while (*p) _dput(*p++); _dput(' ');
    _itoa(_ln, b); p = b; while (*p) _dput(*p++); _dput(' ');
    _itoa(_fr->pi, b); p = b; while (*p) _dput(*p++); _dput(' ');
    while (*s && *s != '\n') _dput(*s++);
    _dput(13);
}
_dsrc() { int c, n; char b[1]; _dcmd('L', ""); n = 0; while (c = _dget()) { b[0] = c; if (c == 13) writeln(1, b, 1); else write(1, b, 1); } }
static char *_dn; static int _dnx() { int n; n = atoi(_dn); while (*_dn && *_dn != ' ') _dn++; if (*_dn) _dn++; return n; }
/* 変数を見る・変える: 型 位置 足す数 長さ 番地か [値] */
_dvar(s, w) char *s;
{
    register char *p; int t, a, m; char *q;
    t = *s; _dn = s + 2; p = (char *)_fr + _dnx(); a = _dnx(); m = _dnx(); if (_dnx()) p = *(char **)p; p += a;
    if (w) { q = _dn; while (*q) q++; *q = -1; q[1] = 0; _ib[259] = 0; _ip = _dn; _im = 0; switch (t) { case 'R': _iR(p); break; case 'I': _iI(p); break; case 'B': _iB(p); break; case 'L': _iL(p); break; case 'S': _iS(p, m); } return; }
    q = _ssp;
    switch (t) { case 'R': _pR(*(_real *)p); break; case 'I': _pI(*(int *)p); break; case 'B': _pI(*p & 255); break; case 'L': _pL(*p); break; case 'S': _pS(_sv(p, m)); }
    _ssp = q; _bf();
}
_debug(err)
{
    char b[250], a[250]; int n, c, k; struct _frm *f; int *eh; register char *p;
    eh = _eh; _eh = 0; _stp = 0; _brk = 0; _tr &= 2;
    if (_op) _bf(); if (_oc) _onl(); _opn = 1; _oc = 0;
    _o("BREAK: "); _o(_pnm[_fr->pi]); _onl();
    for (;;) {
        _o("D:");
        if ((n = readln(0, b, 248)) <= 0) _exit(0);
        b[n - 1] = 0;
        _dcmd('D', b);
        for (;;) {
            p = a; while ((c = _dget()) && c != 13) *p++ = c; *p = 0;
            if (!c) break;
            p = a + 1;
            switch (a[0]) {
            case '=': _o(p); _onl(); break;
            case '-': _o(p); break;
            case 'v': _dvar(p, 0); break;
            case 'n': _onl(); _oc = 0; break;
            case 'a': _dvar(p, 1); break;
            case 'c': if (!err) { _eh = eh; return; } _o("Cannot continue after an error"); _onl(); break;
            case 's': if (!err) { _stp = atoi(p); _tr |= 1; _eh = eh; return; } break;
            case 't': _tr = *p == '1' ? _tr | 2 : _tr & ~2; break;
            case 'q': _exit(0);
            case '!': system(p); break;
            case 'S': for (f = _fr; f; f = f->up) { _o(f == _fr ? "PROCEDURE " : "CALLED BY "); _o(_pnm[f->pi]); _onl(); } break;
            }
        }
    }
}
_tc()
{
    if (_brk) { _debug(0); return; }
    if (_tr & 2 || _stp) { if (_op) { int o, c; o = _op; c = _oc; _bf(); _oc = c; } _dsrc(); }
    if (_stp && --_stp == 0) _debug(0);
}
#else
_tc() { }
_debug(e) { }
#endif
/* ----- 文字列 ----- */
_so(c) { if (_ssp >= &_ss[1499]) _err(47); *_ssp++ = c; }
char *_sv(p, n) register char *p; { char *r; r = _ssp; while (n-- > 0 && *p != -1) _so(*p++); _so(-1); return r; }
_sas(p, n, s) register char *p, *s; { while (n > 0 && *s != -1) { *p++ = *s++; n--; } if (n > 0) *p = -1; }
char *_scat(a, b) register char *a, *b; { char *r; r = _ssp; while (*a != -1) _so(*a++); while (*b != -1) _so(*b++); _so(-1); return r; }
_scmp(a, b) register char *a, *b; { while (*a == *b) { if (*a == -1) return 0; a++; b++; } if (*a == -1) return -1; if (*b == -1) return 1; return (*a & 255) < (*b & 255) ? -1 : 1; }
_slen(s) register char *s; { register char *p; p = s; while (*p != -1) p++; return p - s; }
char *_smid(s, a, n) register char *s; { char *r; if (a < 1) a = 1; while (--a > 0 && *s != -1) s++; r = _ssp; while (n-- > 0 && *s != -1) _so(*s++); _so(-1); return r; }
char *_slft(s, n) char *s; { return _smid(s, 1, n); }
char *_srgt(s, n) char *s; { int l; l = _slen(s); if (n < 0) n = 0; return n >= l ? s : s + (l - n); }
char *_strm(s) char *s; { char *r; register char *p; r = _sv(s, 32767); p = _ssp - 1; while (p > r && p[-1] == ' ') p--; *p = -1; _ssp = p + 1; return r; }
char *_schr(n) { char *r; r = _ssp; _so(n); _so(-1); return r; }
char *_szs(b) register char *b; { char *r; r = _ssp; while (*b) _so(*b++); _so(-1); return r; }
char *_sstI(n) { char b[8]; _itoa(n, b); return _szs(b); }
char *_sstR(v) double v; { char b[24]; _rtoa(v, b); return _szs(b); }
_sasc(s) char *s; { if (*s == -1) _err(67); return *s & 255; }
_ssub(a, b) char *a, *b; { register char *p, *q; char *s; for (s = b; *s != -1; s++) { p = a; q = s; while (*p != -1 && *p == *q) { p++; q++; } if (*p == -1) return s - b + 1; } return 0; }
char *_date() { char t[6], b[20]; int i; register char *p; getime(t); t[0] %= 100; p = b; for (i = 0; i < 6; i++) { *p++ = t[i] / 10 + '0'; *p++ = t[i] % 10 + '0'; *p++ = i < 2 ? '/' : i == 2 ? ' ' : ':'; } p[-1] = 0; return _szs(b); }
static char *_nump;
static _isn(s, b) register char *s; char *b;
{
    register char *p; int d;
    p = b; d = 0;
    while (*s == ' ') s++;
    if (*s == '$') { _dvi = 0; s++; while (*s >= '0' && *s <= '9' || (*s & 0xdf) >= 'A' && (*s & 0xdf) <= 'F') { _dvi = _dvi * 16 + (*s <= '9' ? *s - '0' : (*s & 0xdf) - 55); s++; d = 1; } _nump = s; return d ? 2 : 0; }
    if (*s == '-' || *s == '+') *p++ = *s++;
    while (*s >= '0' && *s <= '9') { *p++ = *s++; d = 1; }
    if (*s == '.') { *p++ = *s++; while (*s >= '0' && *s <= '9') { *p++ = *s++; d = 1; } }
    if (d && (*s == 'E' || *s == 'e')) { *p++ = *s++; if (*s == '-' || *s == '+') *p++ = *s++; while (*s >= '0' && *s <= '9') *p++ = *s++; }
    *p = 0; _nump = s;
    return d;
}
double _sval(s) char *s; { char b[40]; int k; k = _isn(s, b); while (*_nump == ' ') _nump++; if (!k || *_nump != -1) _err(16); return k == 2 ? (double)_dvi : atof(b); }
/* ----- 数 ----- */
_fix(v) double v; { v = v < 0.0 ? v - 0.5 : v + 0.5; if (v >= 32768.0 || v <= -32769.0) _err(52); return (int)(long)v; }
_byt(n) { if (n < -128 || n > 255) _err(52); return n; }
_idv(a, b) { if (!b) _err(45); return a / b; }
_imo(a, b) { if (!b) _err(45); return a % b; }
double _rdv(a, b) double a, b; { if (b == 0.0) _err(45); return a / b; }
double _rmo(a, b) double a, b; { if (b == 0.0) _err(45); return a - b * _int(a / b); }
double _int(v) double v; { return v < 0.0 ? -floor(-v) : floor(v); }
_sgR(v) double v; { return v < 0.0 ? -1 : v > 0.0; }
double _pwr(a, b) double a, b; { if (a < 0.0 && b != _int(b)) _err(67); if (a == 0.0) { if (b < 0.0) _err(45); return b == 0.0 ? 1.0 : 0.0; } return pow(a, b); }
double _sqt(v) double v; { if (v < 0.0) _err(67); return sqrt(v); }
double _lg(v) double v; { if (v <= 0.0) _err(67); return log(v); }
#define DR 0.0174532925199
double _sin(v) double v; { return sin(_dga ? v * DR : v); }
double _cos(v) double v; { return cos(_dga ? v * DR : v); }
double _tan(v) double v; { return _sin(v) / _cos(v); }
static double _ang(v) double v; { return _dga ? v / DR : v; }
double _atn(v) double v; { return _ang(atan(v)); }
double _asn(v) double v; { if (v < -1.0 || v > 1.0) _err(67); return _ang(asin(v)); }
double _acs(v) double v; { if (v < -1.0 || v > 1.0) _err(67); return _ang(acos(v)); }
double _rnd(v) double v;
{
    double r;
    if (v < 0.0) { srand((int)(long)fmod(-v, 32768.0)); v = 0.0; }
    r = (rand() + rand() / 32768.0) / 32768.0;
    return v == 0.0 ? r : r * v;
}
_ix(i, n) { if ((unsigned)i >= (unsigned)n) _err(55); return i; }
/* ----- 入力 ----- */
_inp(n, s) register char *s;
{
    int k;
    if (_op) { k = _opn; _bf(); }
    if (n < 0) { n = 0; k = 1; } else k = n;
    if (s) { while (*s != -1) write(k, s++, 1); } else write(k, "? ", 2);
    _oc = 0;
    if ((k = readln(n, _ib, 256)) < 0) _err(errno); if (k == 0) _err(211);
    if (_ib[k - 1] == 13) k--; _ib[k] = -1; _ip = _ib; _im = 0; _ib[259] = 0;
}
_rdl(n) { int k; if (_op) _bf(); if ((k = readln(n, _ib, 256)) < 0) _err(errno); if (k == 0) _err(211); if (_ib[k - 1] == 13) k--; _ib[k] = -1; _ip = _ib; _im = 1; _ib[259] = 0; }
static _sep() { while (*_ip == ' ') _ip++; if (*_ip == ',' || *_ip == 0) _ip++; else if (*_ip != -1 && !_im) return 0; return 1; }
static _numi() { char b[40]; int k; if (*_ip == -1) return 0; k = _isn(_ip, b); if (!k) return 0; _dvr = k == 2 ? (double)_dvi : atof(b); _ip = _nump; return _sep(); }
_iR(p) _real *p; { if (!_numi()) return _bad(); *p = _dvr; return 1; }
_iI(p) int *p; { if (!_numi() || _dvr > 32767.0 || _dvr < -32768.0) return _bad(); *p = _fix(_dvr); return 1; }
_iB(p) char *p; { if (!_numi() || _dvr > 255.0 || _dvr < 0.0) return _bad(); *p = _fix(_dvr); return 1; }
_iS(p, n) register char *p;
{
    if (_ib[259]) return _bad();
    if (!_im) while (*_ip == ' ') _ip++;
    while (*_ip != -1 && *_ip != 0 && (_im || *_ip != ',')) { if (n > 0) { *p++ = *_ip; n--; } _ip++; }
    if (n > 0) *p = -1;
    if (*_ip != -1) _ip++; else _ib[259] = 1;
    return 1;
}
_iL(p) char *p; { char c; while (*_ip == ' ') _ip++; c = *_ip & 0xdf; if (c != 'T' && c != 'F') return _bad(); *p = c == 'T' ? -1 : 0; while (*_ip != -1 && *_ip != ',' && *_ip) _ip++; return _sep(); }
static _bad() { if (_im == 2) { _err(46); } if (_im) _err(58); _o("** INPUT ERROR - RETYPE **"); _onl(); return 0; }
/* ----- ファイル ----- */
static char *_cs(s) register char *s; { register char *p; p = s; while (*p != -1) p++; *p = 0; if (p >= _ssp) _ssp = p + 1; return s; }
char *_zs(s) char *s; { return _cs(_sv(s, 32767)); }
_open(s, m, cr) char *s;
{
    int p; struct registers r;
    if (_op) _bf();
    s = _zs(s);
    if (cr) { r.rg_a = m; r.rg_b = m & 4 ? 7 : 3; r.rg_x = s; if (_os9(0x83, &r) < 0) _err(errno); return r.rg_a; }
    if ((p = open(s, m)) < 0) _err(errno);
    return p;
}
_clos(p) { if (_op) _bf(); if (close(p) < 0) _err(errno); }
_sk(p, v) double v; { if (v < 0.0 || v > 2147483647.0) _err(78); if (_op) _bf(); if (_seek(p, (long)v) < 0) _err(errno); }
_get(p, a, n) char *a; { int k; if (_op) _bf(); if ((k = read(p, a, n)) < 0) _err(errno); if (k == 0) _err(211); }
_put(p, a, n) char *a; { if (_op) _bf(); if (write(p, a, n) != n) _err(errno); }
_eof(p) { return getstat(6, p, _ss) < 0; }
_ck(n) { if (n < 0) _err(errno); }
_shl(s) char *s; { int r; if (_op) _bf(); _onl0(); r = system(_zs(s)); if (r) _err(r & 255); }
_onl0() { _oc = 0; }
_chn(s) char *s; { s = _zs(s); strcat(s, "\n"); if (_op) _bf(); chain("shell", strlen(s), s, 1, 1, 0); }
/* ----- 外の手続き ----- */
struct _xt { char nm[30]; char *md; int (*en)(); };
static struct _xt _xl[10];
int (**_pft)(); static int _xlc;
static _same(a, b) register char *a, *b; { while (toupper(*a) == toupper(*b)) { if (!*a) return 1; a++; b++; } return 0; }
(*_xlk(s))() char *s;
{
    register struct _xt *p; char *m; struct modhdr *h; register char *q; int k; struct _xt *f;
    f = 0; _xlc = 0;
    if (_pft) for (k = 0; _pft[k]; k++) if (_same(_pnm[k], s)) { _xlc = 1; return _xent = _pft[k]; }
    for (p = _xl; p < &_xl[10]; p++) { if (p->md && !strcmp(p->nm, s)) { _xent = p->en; return p->en; } if (!p->md && !f) f = p; }
    if (!f) _err(32);
    if ((m = modlink(s, 0, 0)) == -1) if ((m = modload(s, 0, 0)) == -1) _err(errno == 207 ? 32 : errno == 216 || errno == 221 ? 43 : errno);
    q = m + *(int *)(m + 4); while (*q > 0) q++; q++;
    k = m[6] & 255;
    if (q[1] == 'B' && q[2] == '9') _xent = m + *(int *)(q + 3);
    else if (k == 0x21 || k == 0x11) _xent = m + *(int *)(m + 9);
    else { munlink(m); _err(43); }
    strncpy(f->nm, s, 29); f->md = m; f->en = _xent;
    return _xent;
}
_xk(n) { if (!_xlc && n & 0x100) _err(n & 255); }
_kil(s) char *s; { register struct _xt *p; s = _zs(s); for (p = _xl; p < &_xl[10]; p++) if (p->md && !strcmp(p->nm, s)) { munlink(p->md); p->md = 0; } }
/* ----- PRINT USING ----- */
static char *_uf, *_up; static int _ug[6], _ud, _urp, _uw, _uq, _uj, _uu; static char *_ugp[6];
_uset(s) char *s; { _uf = _up = _sv(s, 32767); _ud = 0; _urp = 0; }
static int _unum() { int n; n = 0; while (*_up >= '0' && *_up <= '9') n = n * 10 + *_up++ - '0'; return n; }
/* 次の項目の指定まで進む。戻りは指定の文字、終わりなら 0 */
static _unx(last)
{
    int c, n, w;
    w = 0;
    for (;;) {
        if (_urp > 0) { _urp--; return _uu; }
        c = *_up;
        if (c == -1) { if (last) return 0; if (w++) _err(63); _up = _uf; _ud = 0; continue; }
        if (c == ',' || c == ' ') { _up++; continue; }
        if (c == ')') { if (!_ud) _err(63); _up++; if (--_ug[_ud - 1] > 0) _up = _ugp[_ud - 1]; else _ud--; continue; }
        n = _unum(); c = *_up++;
        if (c == '(') { if (_ud >= 6) _err(62); _ug[_ud] = n ? n : 1; _ugp[_ud++] = _up; continue; }
        if (n) _err(63);
        if (c == '\'' || c == '"') { while (*_up != c) { if (*_up == -1) _err(63); _pc(*_up++); } _up++; continue; }
        if (c >= 'a') c -= 32;
        if (c == 'T') { _pt(_unum()); continue; }
        if (c == 'X') { n = _unum(); while (n-- > 0) _pc(' '); continue; }
        if (!index("REIHSB", c)) _err(63);
        if (last) { _up--; return 0; }
        _uw = _unum(); _uq = 0; if (*_up == '.') { _up++; _uq = _unum(); }
        _uj = '<'; if (*_up == '<' || *_up == '>' || *_up == '^') _uj = *_up++;
        _uu = c; if (!_uw) _err(63);
        return c;
    }
}
_uend() { _unx(1); }
static _uout(b, l, z) register char *b;
{
    int p, i;
    if (l > _uw) { for (i = 0; i < _uw; i++) _pc('*'); return; }
    p = _uw - l;
    if (_uj == '>') { while (p-- > 0) _pc(' '); while (l--) _pc(*b++); }
    else { while (l--) _pc(*b++); while (p-- > 0) _pc(' '); }
}
static _uR(v) double v;
{
    char b[70]; register char *p; int l;
    p = b + 1; _fcvt(v, _uu == 'E' ? 'e' : 'f', _uq, p, 1); if (_uu == 'E') { l = strlen(p); p[l - 4 + 0] = 'E'; }
    l = strlen(p);
    if (_uj == '^') { if (*p == '-') { p++; p[l - 1] = '-'; } else { p[l] = ' '; l++; } p[l] = 0; _uj = '>'; _uout(p, l); _uj = '^'; return; }
    if (_uj == '<') { if (*p != '-') { *--p = ' '; l++; } }
    _uout(p, l);
}
static _uI(n)
{
    char b[10]; register char *p; int l, m;
    p = b + 1; _itoa(n, p); l = strlen(p);
    if (_uj == '^') { m = n < 0; if (m) { p++; l--; } if (l + 1 > _uw) { _uw = _uw; _uout(p, 999); return; } _pc(m ? '-' : ' '); for (m = _uw - 1 - l; m > 0; m--) _pc('0'); while (l--) _pc(*p++); return; }
    if (_uj == '<' && *p != '-') { *--p = ' '; l++; }
    _uout(p, l);
}
static _uH(a, n) register char *a;
{
    char b[80]; int i, l, p; register char *q;
    q = b; for (i = 0; i < n && i < 39; i++, a++) { l = *a >> 4 & 15; *q++ = l < 10 ? l + '0' : l + 55; l = *a & 15; *q++ = l < 10 ? l + '0' : l + 55; }
    l = q - b; q = b; if (l > _uw) { q += l - _uw; l = _uw; }
    if (_uj == '^') { for (p = (_uw - l) / 2; p > 0; p--) { _pc(' '); _uw--; } _uj = '<'; _uout(q, l); _uj = '^'; } else _uout(q, l);
}
static _uS(s, l) register char *s;
{
    int p;
    if (l > _uw) l = _uw;
    if (_uj == '^') { p = (_uw - l) / 2; _uw -= p; while (p-- > 0) _pc(' '); _uj = '<'; _uout(s, l); } else _uout(s, l);
}
_yI(n) { switch (_unx(0)) { case 'I': _uI(n); break; case 'R': case 'E': _uR((double)n); break; case 'H': { char b[2]; *(int *)b = n; if (_uw <= 2 && n >= 0 && n < 256) _uH(b + 1, 1); else _uH(b, 2); } break; default: _err(58); } }
_yR(v) double v; { _real r; switch (_unx(0)) { case 'R': case 'E': _uR(v); break; case 'I': _uI(_fix(v)); break; case 'H': r = v; _uH(&r, 5); break; default: _err(58); } }
_yS(s) char *s; { switch (_unx(0)) { case 'S': _uS(s, _slen(s)); break; case 'H': _uH(s, _slen(s)); break; default: _err(58); } }
_yL(n) { char b[1]; switch (_unx(0)) { case 'B': if (n) _uS("True", 4); else _uS("False", 5); break; case 'H': b[0] = n ? -1 : 0; _uH(b, 1); break; default: _err(58); } }
/* ----- READ (DATA) ----- */
double _gR() { if (_dvt == 'R') return _dvr; if (_dvt == 'I') return (double)_dvi; _err(46); }
_gI() { if (_dvt == 'I') return _dvi; if (_dvt == 'R') return _fix(_dvr); _err(46); }
char *_gS() { if (_dvt != 'S') _err(46); return _dvs; }
_gL() { if (_dvt != 'L') _err(46); return _dvi; }
/* ----- 始まりと終わり ----- */
_binit() { _ssp = _ss; _opn = 1; if (_dbg) intercept(_bsig); }
subrun(a) int *a; { int e; _isub = 1; _binit(); if (e = setjmp(_ejb)) return e; _spread(a, _pent); if (_op) _bf(); return 0; }
_sinit(p, n, z) register char *p; { while (n-- > 0) { *p = -1; p += z; } }
/* 引数を OS のシェルから受け取る */
_ag(s, k, p, n) char *s, *p; { _ip = s; _ib[259] = 0; { register char *q; q = s; while (*q) q++; *q = -1; } _im = 2; switch (k) { case 'R': _iR(p); break; case 'I': _iI(p); break; case 'B': _iB(p); break; case 'L': _iL(p); break; case 'S': _iS(p, n); } }
