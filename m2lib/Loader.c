static nm(s, h, d) register char *s; unsigned h; char *d; { unsigned i; for (i = 0; i <= h && i < 28 && s[i]; i++) d[i] = s[i]; d[i] = 0; }
Load_(s, h, m, ok) char *s, *ok; int *m; { char b[30]; nm(s, h, b); *m = _pcI(_m2gv(), 0, b, 0, 0); *ok = *m >= 0; }
Lookup_(m, s, h, p, ph, ok) char *s, *p, *ok; { char b[30]; nm(s, h, b); *ok = ph == 1 && m >= 0 && _pcI(_m2gv(), 1, b, p, m); }
_m2body() { }
