double sqrt(), exp(), log(), sin(), cos(), atan(), floor();
double sqrt_(x) double x; { return sqrt(x); }
double exp_(x) double x; { return exp(x); }
double ln_(x) double x; { return log(x); }
double sin_(x) double x; { return sin(x); }
double cos_(x) double x; { return cos(x); }
double arctan_(x) double x; { return atan(x); }
double real_(n) { return (double)n; }
entier_(x) double x; { return (int)(long)floor(x); }
double atof(); char *_fcvt();
ToStr_(x, d, e, s, h) double x; char *s; unsigned h; { char b[70]; unsigned i; _fcvt(x, e ? 'e' : 'f', d, b, 0); if (e) { i = strlen(b); b[i - 4] = 'E'; } for (i = 0; i <= h && b[i]; i++) s[i] = b[i]; if (i <= h) s[i] = 0; }
FromStr_(s, h, p, ok) register char *s; unsigned h; double *p; char *ok;
{ char b[42]; int i, d; for (i = d = 0; i <= h && i < 40 && s[i]; i++) { b[i] = s[i]; if (b[i] >= '0' && b[i] <= '9') d = 1; else if (b[i] != '.' && b[i] != '-' && b[i] != '+' && (b[i] & 0x5f) != 'E' && b[i] != ' ') { *ok = 0; return; } } b[i] = 0; if (d) *p = atof(b); *ok = d; }
_m2body() { }
