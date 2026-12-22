static nm(s, h, d) register char *s; unsigned h; char *d; { unsigned i; for (i = 0; i <= h && i < 158 && s[i]; i++) d[i] = s[i]; d[i] = 0; }
static ac; static char **av; static ga() { if (!av) _pcI(_m2gv(), 5, &ac, &av, 0); }
ArgCount_() { ga(); return ac; }
GetArg_(n, s, h) char *s; unsigned h; { unsigned i; char *p; ga(); i = 0; if (n < ac) for (p = av[n]; i <= h && *p; ) s[i++] = *p++; if (i <= h) s[i] = 0; }
Shell_(s, h, st) char *s; int *st; { char b[160]; int p, r; nm(s, h, b); strcat(b, "\n"); r = 0; if ((p = os9fork("shell", strlen(b), b, 1, 1, 0)) < 0) r = -1; else while (wait(&r) != p); *st = r; }
Fork_(n, nh, a, ah, id) char *n, *a; int *id; { char b[60], c[160]; nm(n, nh, b); nm(a, ah, c); strcat(c, "\n"); *id = os9fork(b, strlen(c), c, 1, 1, 0); }
Wait_(id, st) int *id, *st; { int r; r = 0; *id = wait(&r); *st = r; }
Kill_(id, s, ok) char *ok; { *ok = kill(id, s) >= 0; }
Sleep_(n) { tsleep(n); }
ProcessId_() { return getpid(); }
GetTime_(y, m, d, h, n, s) int *y, *m, *d, *h, *n, *s; { unsigned char t[6]; getime(t); *y = t[0] + 1900; *m = t[1]; *d = t[2]; *h = t[3]; *n = t[4]; *s = t[5]; }
ChangeDir_(s, h, ok) char *s, *ok; { char b[160]; nm(s, h, b); *ok = chdir(b) >= 0; }
_m2body() { }
