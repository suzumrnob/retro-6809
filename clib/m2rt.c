/* Modula-2 の実行時ライブラリ。どのモジュールにも要る分だけ入る */
extern int errno;
int _pcI(); long _m2gv();
char *_m2nm();
/* 主なモジュールへ頼む: 0 読み込む 1 手続きをさがす 2 終わりに呼ぶもの 3 エラー 4 終わる */
_m2e(c, l) { _pcI(_m2gv(), 3, c, l, _m2nm()); }
_m2halt() { _pcI(_m2gv(), 4, 0, 0, 0); }
_ixo(i, h, l) unsigned i, h; { if (i > h) _m2e(1, l); return i; }
_m2r(v, a, b, l) { if (v < a || v > b) _m2e(2, l); return v; }
_m2z(v, l) { if (!v) _m2e(6, l); return v; }
long _m2zl(v, l) long v; { if (!v) _m2e(6, l); return v; }
_m2cap(c) { return c >= 'a' && c <= 'z' ? c - 32 : c; }
unsigned _m2sr(a, b) { unsigned v; v = 0; if (a < 0) a = 0; for (; a <= b && a < 16; a++) v |= 1 << a; return v; }
/* 文字列を比べる (0 か、いっぱいで終わる) */
_m2sc(a, n, b, m) register unsigned char *a, *b; unsigned n, m;
{
    unsigned x, y;
    for (;;) {
        x = n ? *a++ : 0; y = m ? *b++ : 0;
        if (n) n--; if (m) m--;
        if (x != y) return x < y ? -1 : 1;
        if (!x) return 0;
    }
}
#ifdef M2MAIN
char *modlink(), *modload(), *sbrk(), *strhcpy(), *_m2hd();
struct _mt { char *h; char *y; char *d; char nm[24]; };
static struct _mt _tab[24];
static int _tn, _soft;
static char _lnk[640];
static long _atx;
int _m2ac; char **_m2av;
static long _mk(a, y) char *a, *y; { return ((long)(unsigned)a << 16) | (unsigned)y; }
static _say(s) char *s; { write(2, s, strlen(s)); }
static _dec(n) unsigned n; { char b[6]; int i; i = 5; b[5] = 0; do b[--i] = n % 10 + '0'; while (n /= 10); _say(b + i); }
static _end(c) { long a; if (a = _atx) { _atx = 0; _pcI(a); } _exit(c); }
static _die(m, s) char *m, *s; { if (_soft) return -1; _say("*** "); _say(m); _say(": "); _say(s); writeln(2, "\n", 1); _exit(221); }
static char *_dsc(h) char *h; { register char *q; q = h + *(int *)(h + 4); while (*q > 0) q++; return q + 2; }
/* 標準のモジュールが入っているファイル M2LIB.1 ～ */
static char *_grp = " InOut1 Storage2 Strings2 Terminal2 RealInOut3 MathLib03 FileSystem4 OS94 Graph5 Loader5 ";
static _mgrp(s) register char *s;
{
    register char *p; char *q; char f[10];
    for (p = _grp; *p; p++) if (*p == ' ') { for (q = s; *q && *q == p[1]; q++) p++; if (!*q && p[1] >= '1' && p[1] <= '9' && p[2] == ' ') { strcpy(f, "M2LIB.x"); f[6] = p[1]; return modload(f, 2, 1) != (char *)-1; } }
    return 0;
}
static _mload(s, key) char *s;
{
    register struct _mt *t; register char *p; char *h, *q, *y; int i, j, k, n, off, ky; char b[24]; unsigned z;
    for (i = 0; i < _tn; i++) if (!strcmp(_tab[i].nm, s)) { if (key && *(int *)(_tab[i].d + 2) != key) return _die("version conflict (compile again)", s); return i; }
    if ((h = modlink(s, 2, 1)) == (char *)-1) {
        if (modload(s, 2, 1) == (char *)-1) { if (errno == 207) return _die("out of memory", s); errno = 0; _mgrp(s); if (errno == 207) return _die("out of memory", s); }
        if ((h = modlink(s, 2, 1)) == (char *)-1) return _die(errno == 207 ? "out of memory" : "module not found", s);
    }
    p = _dsc(h);
    if (p[0] != 'M' || p[1] != '2') { munlink(h); return _die("not a Modula-2 module", s); }
    if (key && *(int *)(p + 2) != key) { munlink(h); return _die("version conflict (compile again)", s); }
    if (_tn >= 24) return _die("too many modules", s);
    z = *(unsigned *)(h + 11);
    if ((y = sbrk(z + 2)) == (char *)-1) return _die("out of memory", s);
    i = _tn++; t = &_tab[i]; t->h = h; t->y = y; t->d = p; strncpy(t->nm, s, 23);
    _pcI(_mk(h + *(int *)(p + 4), y));
    if (_mlink(i) < 0) return -1;
    _pcI(_mk(h + *(int *)(p + 6), y));
    return i;
}
/* i 番のモジュールの IMPORT の相手をつなぐ */
static _mlink(i)
{
    register struct _mt *t; register char *p; char *q, *y, *h; int j, k, n, off, ky; char b[24];
    h = _tab[i].h; y = _tab[i].y; p = h + *(int *)(_tab[i].d + 8);
    while (*p) {
        strhcpy(b, p); while (*p > 0) p++; p++;
        ky = *(int *)p; off = *(int *)(p + 2); n = p[4] & 255; p += 5;
        if ((j = _mload(b, ky)) < 0) return -1;
        t = &_tab[j];
        for (k = 0; k < n; k++) {
            q = _item(t, *p++ & 255);
            *(long *)(y + off + k * 4) = *q ? (long)(unsigned)(t->y + *(int *)(q + 1)) << 16 : _mk(t->h + *(int *)(q + 1), t->y);
        }
    }
    return 0;
}
static char *_item(t, n) struct _mt *t; { register char *q; q = t->h + *(int *)(t->d + 10) + 1; while (n-- > 0) { q += 3; while (*q > 0) q++; q++; } return q; }
static char *_emsg[] = { "", "index out of range", "value out of range", "no matching CASE label", "function ended without RETURN", "coroutine ended", "divide by zero" };
_m2dy(op, a, b, c) char *a, *b, *c;
{
    int i, n; char *q; char nm[30];
    switch (op) {
    case 0: _soft = 1; i = _mload(a, 0); _soft = 0; return i;
    case 1: q = _tab[(int)c].h + *(int *)(_tab[(int)c].d + 10); n = *q & 255;
        for (i = 0; i < n; i++) { q = _item(&_tab[(int)c], i); strhcpy(nm, q + 3); if (!*q && !strcmp(nm, a)) { *(long *)b = _mk(_tab[(int)c].h + *(int *)(q + 1), _tab[(int)c].y); return 1; } }
        return 0;
    case 2: _atx = _mk(a, b); return 0;
    case 3: { long x; if (x = _atx) { _atx = 0; _pcI(x); } } writeln(2, "\n", 1); _say("*** "); _say(_emsg[(int)a]); _say(" in "); strhcpy(nm, c); _say(nm); if (b) { _say(", line "); _dec(b); } writeln(2, "\n", 1); _exit(1);
    case 4: _end(0);
    case 5: *(int *)a = _m2ac; *(char ***)b = _m2av; return 0;
    }
}
extern long _pv();
main(argc, argv) char **argv;
{
    _m2ac = argc; _m2av = argv;
    _m2ls(_lnk, _lnk + 632);
    _m2sv(_pv(_m2dy));
    _tab[0].h = _m2hd(); _tab[0].y = 0; _tab[0].d = _dsc(_tab[0].h); strhcpy(_tab[0].nm, _tab[0].h + *(int *)(_tab[0].h + 4)); _tn = 1;
    _tab[0].y = _m2dt();
    _mlink(0);
    _m2body();
    _end(0);
}
#asm
__m2dt tfr y,d
 rts
#endasm
#endif
