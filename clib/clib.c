#include <stdio.h>
#include <string.h>
extern int errno;
char *malloc(), *sbrk();
long atol();
/* ----- 入出力 ----- */
#define F_RD 1
#define F_WR 2
#define F_EOF 4
#define F_ERR 8
#define F_TTY 16
#define F_CHK 32
#define F_STR 64
#define F_LAST 128
FILE _iob[16] = { {0,0,0,F_RD,0,-1}, {0,0,0,F_WR,1,-1}, {0,0,0,F_WR,2,-1} };
static char _sbuf[3][256];
static int (*_atx)() = 0;
static _closeall()
{
    register int i;
    for (i = 0; i < 16; i++) if (_iob[i]._f & F_WR) fflush(&_iob[i]);
}
static _chk(f) register FILE *f;
{
    char o[32];
    f->_f |= F_CHK;
    _atx = _closeall;
    if (f->_f & F_STR) return;
    if (getstat(0, f->_d, o) == 0 && o[0] == 0) f->_f |= F_TTY;
    if (f < &_iob[3]) f->_b = _sbuf[f - _iob];
    else if ((f->_b = malloc(256)) == 0) { f->_f |= F_ERR; f->_b = _sbuf[2]; }
}
fflush(f) register FILE *f;
{
    register char *p; int n;
    if (!(f->_f & F_LAST)) return 0;
    p = f->_b;
    while (f->_c > 0) {
        n = f->_f & F_TTY ? writeln(f->_d, p, f->_c) : write(f->_d, p, f->_c);
        if (n <= 0) { f->_f |= F_ERR; f->_c = 0; return EOF; }
        p += n; f->_c -= n;
    }
    f->_f &= ~F_LAST; f->_c = 0;
    return 0;
}
static _fill(f) register FILE *f;
{
    int n;
    if (!(f->_f & F_RD)) return EOF;
    if (!(f->_f & F_CHK)) _chk(f);
    if (f->_f & F_STR) return EOF;
    if (f->_f & F_LAST) fflush(f);
    if (f->_f & F_TTY) {
        fflush(stdout);
        if (f->_f & F_EOF) return EOF;
        n = readln(f->_d, f->_b, 256);
    } else n = read(f->_d, f->_b, 256);
    if (n <= 0) { f->_f |= n < 0 ? F_ERR : F_EOF; f->_c = 0; return EOF; }
    f->_c = n; f->_p = f->_b;
    return 0;
}
fgetc(f) register FILE *f;
{
    int c;
    if (f->_u != -1) { c = f->_u; f->_u = -1; return c; }
    if (f->_f & F_LAST) fflush(f);
    if (f->_c <= 0 && _fill(f)) return EOF;
    f->_c--;
    return *f->_p++ & 255;
}
ungetc(c, f) FILE *f; { if (c != EOF) f->_u = c & 255; return c; }
fputc(c, f) register FILE *f;
{
    if (f->_f & F_STR) { *f->_p++ = c; return c; }
    if (!(f->_f & F_WR)) return EOF;
    if (!(f->_f & F_CHK)) _chk(f);
    if (!(f->_f & F_LAST)) {
        if (f->_c > 0 && f->_f & F_RD) _seek(f->_d, _gs_pos(f->_d) - (long)f->_c);
        f->_f |= F_LAST; f->_c = 0;
    }
    f->_b[f->_c++] = c;
    if (f->_c == 256 || (char)c == '\n' && f->_f & F_TTY) if (fflush(f)) return EOF;
    return c & 255;
}
long _gs_pos(), _gs_size();
getchar() { return fgetc(stdin); }
putchar(c) { return fputc(c, stdout); }
fputs(s, f) register char *s; FILE *f; { while (*s) fputc(*s++, f); return 0; }
puts(s) char *s; { fputs(s, stdout); fputc('\n', stdout); return 0; }
char *fgets(s, n, f) char *s; FILE *f;
{
    register char *p; int c;
    p = s;
    while (--n > 0) { if ((c = fgetc(f)) == EOF) break; *p++ = c; if (c == '\n') break; }
    if (p == s) return 0;
    *p = 0;
    return s;
}
char *gets(s) char *s;
{
    register char *p; int c;
    p = s;
    while ((c = fgetc(stdin)) != '\n') { if (c == EOF) { if (p == s) return 0; break; } *p++ = c; }
    *p = 0;
    return s;
}
FILE *fdopen(d, m) char *m;
{
    register FILE *f;
    for (f = _iob; f < &_iob[16]; f++) if (f->_f == 0) {
        f->_f = *m == 'r' ? F_RD : F_WR;
        if (m[1] == '+' || m[1] && m[2] == '+') f->_f = F_RD | F_WR;
        f->_d = d; f->_c = 0; f->_u = -1; f->_b = 0;
        return f;
    }
    errno = 200;
    return 0;
}
FILE *fopen(n, m) char *n, *m;
{
    int d, u;
    FILE *f;
    u = m[1] == '+' || m[1] && m[2] == '+';
    switch (*m) {
    case 'r': d = open(n, u ? 3 : 1); break;
    case 'd': d = open(n, 0x81); m = "r"; break;
    case 'w': d = creat(n, 3); if (u && d >= 0) { close(d); d = open(n, 3); } break;
    case 'a': if ((d = open(n, u ? 3 : 2)) < 0) d = creat(n, 3); else _seek(d, _gs_size(d)); break;
    default: errno = 203; return 0;
    }
    if (d < 0) return 0;
    if ((f = fdopen(d, m)) == 0) close(d);
    return f;
}
fclose(f) register FILE *f;
{
    int r;
    if (!f->_f) return EOF;
    r = fflush(f) | (f->_f & F_ERR);
    if (f->_f & F_CHK && f >= &_iob[3] && f->_b && f->_b != _sbuf[2]) free(f->_b);
    close(f->_d);
    f->_f = 0;
    return r ? EOF : 0;
}
FILE *freopen(n, m, f) char *n, *m; FILE *f;
{
    fclose(f);
    return fopen(n, m);
}
fread(p, z, n, f) register char *p; FILE *f;
{
    int i, j, c;
    for (i = 0; i < n; i++) for (j = 0; j < z; j++) { if ((c = fgetc(f)) == EOF) return i; *p++ = c; }
    return i;
}
fwrite(p, z, n, f) register char *p; FILE *f;
{
    int i, j;
    for (i = 0; i < n; i++) for (j = 0; j < z; j++) if (fputc(*p++, f) == EOF && f->_f & F_ERR) return i;
    return i;
}
long lseek(d, o, w) long o;
{
    if (w == 1) o += _gs_pos(d); else if (w == 2) o += _gs_size(d);
    if (_seek(d, o) < 0) return -1L;
    return o;
}
long ftell(f) register FILE *f;
{
    long p;
    p = _gs_pos(f->_d);
    if (f->_f & F_LAST) return p + f->_c;
    return p - f->_c - (f->_u != -1);
}
fseek(f, o, w) register FILE *f; long o;
{
    if (w == 1) { o += ftell(f); w = 0; }
    fflush(f);
    f->_c = 0; f->_u = -1; f->_f &= ~F_EOF;
    return lseek(f->_d, o, w) < 0 ? EOF : 0;
}
rewind(f) FILE *f; { return fseek(f, 0L, 0); }
feof(f) FILE *f; { return f->_f & F_EOF; }
ferror(f) FILE *f; { return f->_f & F_ERR; }
clearerr(f) FILE *f; { f->_f &= ~(F_EOF | F_ERR); }
fileno(f) FILE *f; { return f->_d; }
exit(n) { if (_atx) (*_atx)(); _exit(n); }
/* ----- printf ----- */
static char *_ultos(p, v, b, up) register char *p; unsigned long v;
{
    register unsigned n; int d;
    *--p = 0;
    if (v < 65536L) {
        n = v;
        do { d = n % b; *--p = d < 10 ? d + '0' : d + up; } while (n /= b);
    } else do { d = v % b; *--p = d < 10 ? d + '0' : d + up; } while (v /= b);
    return p;
}
#ifdef USEFLOAT
static double _tens(n)
{
    double r, b; int m;
    m = n < 0; if (m) n = -n;
    r = 1.0; b = 10.0;
    while (n) { if (n & 1) r *= b; n >>= 1; if (n) b *= b; }
    return m ? 1.0 / r : r;
}
/* v を 10 進の数字 n 桁に。戻りは 10 の何乗か */
static _digs(v, n, s) double v; register char *s;
{
    int e, d, i;
    if (v == 0.0) { while (n-- > 0) *s++ = '0'; *s = 0; return 0; }
    e = ((*(unsigned char *)&v - 129) * 3) / 10;
    if (e > 30) { v /= 1e30; v /= _tens(e - 30); } else if (e < -30) { v *= 1e30; v *= _tens(-e - 30); } else if (e) if (e > 0) v /= _tens(e); else v *= _tens(-e);
    while (v >= 10.0) { v /= 10.0; e++; }
    while (v < 1.0) { v *= 10.0; e--; }
    if (n < 10) { v += 0.5 * _tens(1 - n); if (v >= 10.0) { v = 1.0; e++; if (n == 0) n = 0; } }
    for (i = 0; i < n; i++) {
        d = v; if (d > 9) d = 9;
        *s++ = i < 11 ? d + '0' : '0';
        v = (v - d) * 10.0;
    }
    *s = 0;
    return e;
}
static char *_fcvt(v, c, pr, b, alt) double v; char *b;
{
    register char *p; char dg[60]; int e, i, n, g;
    p = b; g = 0;
    if (v < 0.0) { *p++ = '-'; v = -v; }
    if (pr < 0) pr = 6;
    if (pr > 40) pr = 40;
    if (c == 'g' || c == 'G') {
        g = 1; if (pr == 0) pr = 1;
        e = _digs(v, pr, dg);
        if (e < -4 || e >= pr) { c -= 2; pr--; } else { c = 'f'; pr -= e + 1; }
    }
    if (c == 'f') {
        e = _digs(v, 1, dg);
        n = e + 1 + pr;
        if (v == 0.0) { n = pr + 1; e = 0; }
        if (n > 50) n = 50;
        if (n > 0) { e = _digs(v, n, dg); if (e + 1 + pr > n && n < 50) e = _digs(v, ++n, dg); }
        else if (n == 0 && dg[0] >= '5' && v / _tens(e) >= 5.0) { strcpy(dg, "1"); e++; n = 1; }
        else { n = 0; dg[0] = 0; }
        if (n == 0) e = -pr - 1;
        if (e < 0) *p++ = '0';
        else for (i = 0; i <= e; i++) *p++ = i < n ? dg[i] : '0';
        if (pr || alt) *p++ = '.';
        for (i = 1; i <= pr; i++) *p++ = e + i < 0 || e + i >= n ? '0' : dg[e + i];
    } else {
        e = _digs(v, pr + 1, dg);
        *p++ = dg[0];
        if (pr || alt) *p++ = '.';
        for (i = 1; i <= pr; i++) *p++ = dg[i];
        n = p - b;
    }
    if (g && !alt) { for (i = 0; b[i] && &b[i] < p; i++) if (b[i] == '.') { while (p[-1] == '0') p--; if (p[-1] == '.') p--; break; } }
    if (c != 'f') { *p++ = c; if (e < 0) { *p++ = '-'; e = -e; } else *p++ = '+'; *p++ = e / 10 + '0'; *p++ = e % 10 + '0'; }
    *p = 0;
    return b;
}
#endif
_doprnt(f, ap, o) register char *f; int *ap; register FILE *o;
{
    char buf[110]; char *s, *t; int c, w, p, left, zero, lng, n, neg, plus, alt; unsigned long v;
    while (c = *f++) {
        if (c != '%') { fputc(c, o); continue; }
        left = zero = lng = plus = alt = 0; w = 0; p = -1;
        for (;; f++) if (*f == '-') left = 1; else if (*f == '0') zero = 1; else if (*f == '+') plus = '+'; else if (*f == ' ') { if (!plus) plus = ' '; } else if (*f == '#') alt = 1; else break;
        if (*f == '*') { w = *ap++; f++; if (w < 0) { left = 1; w = -w; } } else while (*f >= '0' && *f <= '9') w = w * 10 + *f++ - '0';
        if (*f == '.') { p = 0; f++; if (*f == '*') { p = *ap++; f++; } else while (*f >= '0' && *f <= '9') p = p * 10 + *f++ - '0'; }
        while (*f == 'l' || *f == 'h') if (*f++ == 'l') lng = 1;
        neg = 0; s = buf;
        switch (c = *f++) {
        case 'd': case 'i':
            if (lng) { v = *(long *)ap; ap += 2; } else v = (long)*ap++;
            if ((long)v < 0) { neg = '-'; v = -v; } else neg = plus;
            c = 10; goto num;
        case 'u': c = 10; goto uns;
        case 'o': c = 8; goto uns;
        case 'x': case 'X': c -= 'x' - 16; if (c != 16) { lng |= 2; c = 16; }
        uns: if (lng & 1) { v = *(long *)ap; ap += 2; } else v = (unsigned)*ap++;
        num: t = s = _ultos(buf + 100, v, c, lng & 2 ? 'A' - 10 : 'a' - 10);
            if (alt && c == 16 && v) { *--s = lng & 2 ? 'X' : 'x'; *--s = '0'; }
            while (strlen(t) < p) { *--t = '0'; s = t; }
            if (neg) { if (zero && !left) { fputc(neg, o); w--; } else *--s = neg; }
            break;
        case 'c': buf[0] = *ap++; buf[1] = 0; p = 1; if (!buf[0]) { fputc(0, o); continue; } zero = 0; break;
        case 's': s = (char *)*ap++; if (!s) s = "(null)"; zero = 0;
            n = strlen(s); if (p >= 0 && p < n) n = p; goto put;
#ifdef USEFLOAT
        case 'e': case 'E': case 'f': case 'g': case 'G':
            _fcvt(*(double *)ap, c, p, buf + 1, alt); ap += 4; s = buf + 1;
            if (plus && *s != '-') *--s = plus;
            if (zero && !left && (*s == '-' || *s == '+' || *s == ' ')) { fputc(*s++, o); w--; }
            break;
#endif
        case 0: return;
        default: buf[0] = c; buf[1] = 0; zero = 0;
        }
        n = strlen(s);
    put: w -= n;
        if (!left) while (w-- > 0) fputc(zero ? '0' : ' ', o);
        while (n-- > 0) fputc(*s++, o);
        if (left) while (w-- > 0) fputc(' ', o);
    }
}
printf(f, a) char *f; { _doprnt(f, &a, stdout); }
fprintf(o, f, a) FILE *o; char *f; { _doprnt(f, &a, o); }
char *sprintf(s, f, a) char *s, *f;
{
    FILE t;
    t._f = F_STR | F_WR; t._p = s;
    _doprnt(f, &a, &t);
    *t._p = 0;
    return s;
}
/* ----- scanf ----- */
static _scn(o, f, ap) register FILE *o; register char *f; int **ap;
{
    int n, c, w, lng, neg, b, d, sup; long v; char *s, *t; char buf[40];
    n = 0;
    while (*f) {
        if (*f <= ' ') { while ((c = fgetc(o)) == ' ' || c == '\t' || c == '\n' || c == '\l'); ungetc(c, o); f++; continue; }
        if (*f != '%') { if ((c = fgetc(o)) != (*f & 255)) { ungetc(c, o); return n ? n : c == EOF ? EOF : 0; } f++; continue; }
        f++; sup = w = lng = 0;
        if (*f == '*') { sup = 1; f++; }
        while (*f >= '0' && *f <= '9') w = w * 10 + *f++ - '0';
        while (*f == 'l' || *f == 'h') if (*f++ == 'l') lng = 1;
        d = *f++;
        if (d != 'c') { while ((c = fgetc(o)) == ' ' || c == '\t' || c == '\n' || c == '\l'); } else c = fgetc(o);
        if (c == EOF) return n ? n : EOF;
        if (!w) w = d == 'c' ? 1 : 32767;
        switch (d) {
        case 'c': s = sup ? 0 : *ap++; do { if (s) *s++ = c; } while (--w > 0 && (c = fgetc(o)) != EOF); if (!sup) n++; break;
        case 's': s = sup ? 0 : *ap++;
            while (c != EOF && c > ' ' && w-- > 0) { if (s) *s++ = c; c = fgetc(o); }
            ungetc(c, o); if (s) { *s = 0; n++; } break;
        case 'd': case 'u': b = 10; goto num;
        case 'o': b = 8; goto num;
        case 'x': b = 16;
        num: neg = 0; v = 0; sup |= 2;
            if (c == '-' || c == '+') { neg = c == '-'; c = fgetc(o); w--; }
            while (w-- > 0) {
                d = c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : c >= 'A' && c <= 'F' ? c - 'A' + 10 : 99;
                if (d >= b) break;
                v = v * b + d; sup &= ~2; c = fgetc(o);
            }
            ungetc(c, o);
            if (sup & 2) return n;
            if (neg) v = -v;
            if (!sup) { if (lng) *(long *)*ap = v; else **ap = v; ap++; n++; }
            break;
#ifdef USEFLOAT
        case 'f': case 'e': case 'g': t = buf;
            while (w-- > 0 && (c >= '0' && c <= '9' || c == '.' || c == '-' || c == '+' || c == 'e' || c == 'E') && t < buf + 39) { *t++ = c; c = fgetc(o); }
            ungetc(c, o); *t = 0;
            if (t == buf) return n;
            if (!sup) { if (lng) *(double *)*ap = atof(buf); else *(float *)*ap = atof(buf); ap++; n++; }
            break;
#endif
        default: ungetc(c, o); return n;
        }
    }
    return n;
}
#ifdef USEFLOAT
double atof();
#endif
scanf(f, a) char *f; { return _scn(stdin, f, &a); }
fscanf(o, f, a) FILE *o; char *f; { return _scn(o, f, &a); }
sscanf(s, f, a) char *s, *f;
{
    FILE t;
    t._f = F_STR | F_RD | F_CHK; t._p = s; t._c = strlen(s); t._u = -1;
    return _scn(&t, f, &a);
}
/* ----- 文字列 ----- */
char *strcat(a, b) char *a, *b; { strcpy(a + strlen(a), b); return a; }
char *strncpy(a, b, n) char *a; register char *b;
{ register char *p; p = a; while (n-- > 0) if (*p++ = *b) b++; return a; }
char *strncat(a, b, n) char *a; register char *b;
{ register char *p; p = a + strlen(a); while (n-- > 0 && (*p = *b++)) p++; *p = 0; return a; }
strncmp(a, b, n) register char *a, *b;
{ while (n-- > 0) { if (*a != *b) return (*a & 255) - (*b & 255); if (!*a++) return 0; b++; } return 0; }
char *index(s, c) register char *s; { do if (*s == (char)c) return s; while (*s++); return 0; }
char *rindex(s, c) register char *s; { char *r; r = 0; do if (*s == (char)c) r = s; while (*s++); return r; }
char *strchr(s, c) char *s; { return index(s, c); }
char *strrchr(s, c) char *s; { return rindex(s, c); }
char *strstr(s, t) register char *s; char *t; { int n; n = strlen(t); do if (!strncmp(s, t, n)) return s; while (*s++); return 0; }
char *strhcpy(a, b) char *a; register char *b; { register char *p; p = a; while (*b > 0) *p++ = *b++; if (*b) *p++ = *b & 127; *p = 0; return a; }
memcmp(a, b, n) register char *a, *b; { while (n-- > 0) if (*a++ != *b++) return (a[-1] & 255) - (b[-1] & 255); return 0; }
/* ----- 文字の種類 ----- */
isupper(c) { return c >= 'A' && c <= 'Z'; }
islower(c) { return c >= 'a' && c <= 'z'; }
isalpha(c) { return c >= 'A' && c <= 'Z' || c >= 'a' && c <= 'z'; }
isdigit(c) { return c >= '0' && c <= '9'; }
isalnum(c) { return isalpha(c) || isdigit(c); }
isxdigit(c) { return isdigit(c) || c >= 'A' && c <= 'F' || c >= 'a' && c <= 'f'; }
isspace(c) { return c == ' ' || c >= 9 && c <= 13; }
isprint(c) { return c >= ' ' && c < 127; }
iscntrl(c) { return c >= 0 && c < ' ' || c == 127; }
ispunct(c) { return isprint(c) && c != ' ' && !isalnum(c); }
toupper(c) { return c >= 'a' && c <= 'z' ? c - 32 : c; }
tolower(c) { return c >= 'A' && c <= 'Z' ? c + 32 : c; }
/* ----- 数 ----- */
atoi(s) register char *s;
{ int n, g; n = g = 0; while (*s == ' ' || *s == '\t') s++; if (*s == '-') { g = 1; s++; } else if (*s == '+') s++; while (*s >= '0' && *s <= '9') n = n * 10 + *s++ - '0'; return g ? -n : n; }
long atol(s) register char *s;
{ long n; int g; n = 0; g = 0; while (*s == ' ' || *s == '\t') s++; if (*s == '-') { g = 1; s++; } else if (*s == '+') s++; while (*s >= '0' && *s <= '9') n = n * 10 + *s++ - '0'; return g ? -n : n; }
abs(n) { return n < 0 ? -n : n; }
long labs(n) long n; { return n < 0 ? -n : n; }
static unsigned long _seed = 1;
srand(n) unsigned n; { _seed = n; }
rand() { _seed = _seed * 1103515245L + 12345; return (int)(_seed >> 16) & 32767; }
qsort(b, n, z, cmp) char *b; unsigned n; int (*cmp)();
{
    register char *i, *j; char *l, *h; int k, c;
    while (n > 1) {
        l = b; h = b + (n - 1) * z;
        i = l; j = h; l = b + (n / 2) * z;
        for (;;) {
            while (i < j && (*cmp)(i, l) <= 0) if (i == l) break; else i += z;
            while (j > i && (*cmp)(l, j) <= 0) if (j == l) break; else j -= z;
            if (i >= j) break;
            for (k = 0; k < z; k++) { c = i[k]; i[k] = j[k]; j[k] = c; }
            if (l == i) l = j; else if (l == j) l = i;
        }
        k = (i - b) / z;
        if (k < n - k - 1) { qsort(b, k, z, cmp); b = i + z; n = n - k - 1; }
        else { qsort(i + z, n - k - 1, z, cmp); n = k; }
    }
}
/* ----- メモリ ----- */
struct _mh { struct _mh *nx; unsigned sz; };
static struct _mh _mb0 = { 0, 0 };
static struct _mh *_mfr = 0;
char *malloc(n) unsigned n;
{
    register struct _mh *p, *q; unsigned u;
    u = (n + 7) / 4;
    if (!_mfr) { _mb0.nx = _mfr = &_mb0; }
    q = _mfr;
    for (p = q->nx;; q = p, p = p->nx) {
        if (p->sz >= u) {
            if (p->sz == u) q->nx = p->nx; else { p->sz -= u; p += p->sz; p->sz = u; }
            _mfr = q;
            return (char *)(p + 1);
        }
        if (p == _mfr) {
            n = u < 256 ? 256 : u;
            if ((p = sbrk(n * 4)) == -1) { n = u; if ((p = sbrk(n * 4)) == -1) return 0; }
            p->sz = n; free(p + 1);
            p = _mfr;
        }
    }
}
free(a) char *a;
{
    register struct _mh *b, *p;
    if (!a) return;
    b = (struct _mh *)a - 1;
    for (p = _mfr; !(b > p && b < p->nx); p = p->nx) if (p >= p->nx && (b > p || b < p->nx)) break;
    if (b + b->sz == p->nx) { b->sz += p->nx->sz; b->nx = p->nx->nx; } else b->nx = p->nx;
    if (p + p->sz == b) { p->sz += b->sz; p->nx = b->nx; } else p->nx = b;
    _mfr = p;
}
char *calloc(n, z) unsigned n, z; { char *p; n *= z; if (p = malloc(n)) memset(p, 0, n); return p; }
char *realloc(a, n) char *a; unsigned n;
{
    char *p; unsigned o;
    if (!a) return malloc(n);
    o = (((struct _mh *)a)[-1].sz - 1) * 4;
    if (n <= o) return a;
    if (p = malloc(n)) { memcpy(p, a, o); free(a); }
    return p;
}
/* ----- そのほか ----- */
sleep(n) { while (n-- > 0) tsleep(60); return 0; }
system(s) char *s;
{
    char b[130]; int r, p;
    if (_atx) (*_atx)();
    strncpy(b, s, 128); b[128] = 0; strcat(b, "\n");
    if ((p = os9fork("shell", strlen(b), b, 1, 1, 0)) < 0) return -1;
    while (wait(&r) != p);
    return r;
}
#ifdef USEFLOAT
double fabs(x) double x; { return x < 0.0 ? -x : x; }
double floor(x) double x;
{
    long n; double r;
    if (*(unsigned char *)&x > 159) return x;
    n = x; r = n;
    return r > x ? r - 1.0 : r;
}
double ceil(x) double x; { return -floor(-x); }
double fmod(x, y) double x, y; { double q; if (y == 0.0) return 0.0; q = x / y; return x - y * (q < 0.0 ? ceil(q) : floor(q)); }
double ldexp(x, n) double x; { register unsigned char *p; p = &x; if (*p) *p += n; return x; }
double atof(s) register char *s;
{
    double v, d; int g, e, x, n;
    g = 0; e = 0; v = 0.0;
    while (*s == ' ' || *s == '\t') s++;
    if (*s == '-') { g = 1; s++; } else if (*s == '+') s++;
    while (*s >= '0' && *s <= '9') v = v * 10.0 + (*s++ - '0');
    if (*s == '.') { s++; while (*s >= '0' && *s <= '9') { v = v * 10.0 + (*s++ - '0'); e--; } }
    if (*s == 'e' || *s == 'E') { x = atoi(++s); e += x; }
    if (v != 0.0 && e) {
        while (e < -37) { v /= 1e37; e += 37; }
        if (e < 0) v /= _tens(-e); else v *= _tens(e);
    }
    return g ? -v : v;
}
double sqrt(x) double x;
{
    double r; int i; unsigned char *p;
    if (x <= 0.0) { if (x < 0.0) errno = 33; return 0.0; }
    r = x; p = &r; *p = (*p - 128) / 2 + 128;
    for (i = 0; i < 5; i++) r = (r + x / r) * 0.5;
    return r;
}
#define HPI 1.57079632679
double sin(x) double x;
{
    double y, z; int n;
    y = floor(x / HPI + 0.5);
    n = (int)(long)fmod(y, 4.0);
    if (n < 0) n += 4;
    x = (x - y * 1.5707963110) - y * 1.57948966e-8;
    z = x * x;
    if (n & 1) y = 1.0 - z * (0.5 - z * (4.1666666667e-2 - z * (1.3888888889e-3 - z * (2.4801587e-5 - z * 2.755732e-7))));
    else y = x * (1.0 - z * (0.16666666667 - z * (8.3333333333e-3 - z * (1.9841269841e-4 - z * (2.7557319e-6 - z * 2.50521e-8)))));
    return n & 2 ? -y : y;
}
double cos(x) double x; { return sin(x + HPI); }
double tan(x) double x; { return sin(x) / cos(x); }
double atan(x) double x;
{
    double z; int g, i, s;
    s = x < 0.0; if (s) x = -x;
    i = x > 1.0; if (i) x = 1.0 / x;
    g = x > 0.26794919243; if (g) x = (x * 1.7320508076 - 1.0) / (x + 1.7320508076);
    z = x * x;
    x *= 1.0 - z * (0.33333333333 - z * (0.2 - z * (0.14285714286 - z * (0.11111111111 - z * (0.0909090909 - z * 0.0750)))));
    if (g) x += 0.5235987756;
    if (i) x = HPI - x;
    return s ? -x : x;
}
double atan2(y, x) double y, x;
{
    if (x == 0.0) return y > 0.0 ? HPI : y < 0.0 ? -HPI : 0.0;
    if (x > 0.0) return atan(y / x);
    return atan(y / x) + (y < 0.0 ? -3.14159265359 : 3.14159265359);
}
double asin(x) double x; { return atan2(x, sqrt(1.0 - x * x)); }
double acos(x) double x; { return HPI - asin(x); }
double log(x) double x;
{
    double z; int e; unsigned char *p;
    if (x <= 0.0) { errno = 33; return -1e38; }
    p = &x; e = *p - 128; *p = 128;
    if (x < 0.70710678119) { x *= 2.0; e--; }
    x = (x - 1.0) / (x + 1.0); z = x * x;
    return x * (2.0 + z * (0.66666666667 + z * (0.4 + z * (0.28571428571 + z * (0.22222222222 + z * (0.181818182 + z * 0.16)))))) + e * 0.69314718056;
}
double log10(x) double x; { return log(x) * 0.43429448190; }
double exp(x) double x;
{
    double r; int n;
    if (x > 88.0) { errno = 34; return 1.7e38; }
    if (x < -88.0) return 0.0;
    n = floor(x * 1.44269504089 + 0.5);
    x = (x - n * 0.693145752) - n * 1.42860682e-6;
    r = 1.0 + x * (1.0 + x * (0.5 + x * (0.16666666667 + x * (4.1666666667e-2 + x * (8.3333333333e-3 + x * (1.3888888889e-3 + x * (1.9841269841e-4 + x * 2.48015873e-5)))))));
    return ldexp(r, n);
}
double pow(x, y) double x, y;
{
    int n; double r;
    n = 0;
    if (y > -32767.0 && y < 32767.0) n = y;
    if (n == y) {
        if (n < 0) { n = -n; x = 1.0 / x; }
        for (r = 1.0; n; n >>= 1) { if (n & 1) r *= x; if (n > 1) x *= x; }
        return r;
    }
    return exp(y * log(x));
}
#endif
