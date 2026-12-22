struct F { unsigned char res, eof; int path; long pos; }; long _gs_size();
static struct F *bf; static char bb[256]; static int bn, bi, wr;
static nm(s, h, d) register char *s; unsigned h; char *d; { unsigned i; for (i = 0; i <= h && i < 79 && s[i]; i++) d[i] = s[i]; d[i] = 0; }
/* 置き場は 1 つ。別のファイルに移るときに片付ける */
static sync() { if (bf) { if (wr) { if (bi && write(bf->path, bb, bi) != bi) bf->res = 1; } else if (bi < bn) _seek(bf->path, bf->pos); } bf = 0; bn = bi = wr = 0; }
static use(f, w) struct F *f; { if (bf != f || wr != w) { sync(); bf = f; wr = w; } }
static op(f, p) struct F *f; { f->path = p; f->res = p < 0; f->eof = 0; f->pos = 0; }
Lookup_(f, s, h, n) struct F *f; char *s; { char b[80]; int p; nm(s, h, b); if ((p = open(b, 3)) < 0) if ((p = open(b, 1)) < 0 && n) p = creat(b, 3); if (n && p >= 0) { close(p); if ((p = open(b, 3)) < 0) p = open(b, 1); } op(f, p); }
Create_(f, s, h) struct F *f; char *s; { char b[80]; int p; nm(s, h, b); if ((p = creat(b, 3)) >= 0) { close(p); p = open(b, 3); } op(f, p); }
Close_(f) struct F *f; { if (bf == f) sync(); if (f->path >= 0) f->res = close(f->path) < 0; f->path = -1; }
Delete_(s, h, ok) char *s, *ok; { char b[80]; nm(s, h, b); *ok = unlink(b) >= 0; }
static gc(f) register struct F *f; { if (f->path < 0) { f->eof = 1; f->res = 1; return -1; } use(f, 0); if (bi >= bn) { bn = read(f->path, bb, 256); bi = 0; if (bn <= 0) { bn = 0; f->eof = 1; return -1; } } f->pos++; return bb[bi++] & 255; }
static pc(f, c) register struct F *f; { if (f->path < 0) { f->res = 1; return; } use(f, 1); bb[bi++] = c; f->pos++; if (bi == 256) { if (write(f->path, bb, 256) != 256) f->res = 1; bi = 0; } }
ReadChar_(f, p) struct F *f; char *p; { int c; c = gc(f); *p = c < 0 ? 0 : c; }
WriteChar_(f, c) struct F *f; { pc(f, c); }
ReadLine_(f, s, h) struct F *f; char *s; unsigned h; { unsigned i; int c; i = 0; while ((c = gc(f)) >= 0 && c != 13) if (i <= h) s[i++] = c; if (i <= h) s[i] = 0; if (i) f->eof = 0; }
WriteString_(f, s, h) struct F *f; char *s; unsigned h; { unsigned i; for (i = 0; i <= h && s[i]; i++) pc(f, s[i]); }
WriteLn_(f) struct F *f; { pc(f, 13); }
ReadWord_(f, p) struct F *f; char *p; { ReadBlock_(f, p, 1); }
WriteWord_(f, w) struct F *f; { WriteBlock_(f, &w, 1); }
ReadBlock_(f, p, h) struct F *f; register char *p; unsigned h; { unsigned i; int c; for (i = 0; i <= h; i++) { if ((c = gc(f)) < 0) return; *p++ = c; } }
WriteBlock_(f, p, h) struct F *f; register char *p; unsigned h; { unsigned i; for (i = 0; i <= h; i++) pc(f, *p++); }
SetPos_(f, n) struct F *f; long n; { if (bf == f) sync(); f->pos = n; f->eof = 0; f->res = _seek(f->path, n) < 0; }
GetPos_(f, p) struct F *f; long *p; { *p = f->pos; }
Length_(f, p) struct F *f; long *p; { if (bf == f && wr) sync(); *p = _gs_size(f->path); }
_m2body() { }
