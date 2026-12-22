char *malloc();
ALLOCATE_(a, n) char **a; unsigned n; { if ((*a = malloc(n)) == 0) { _st("*** out of memory\n"); _m2halt(); } }
static _st(s) char *s; { writeln(2, s, strlen(s)); }
DEALLOCATE_(a, n) char **a; { free(*a); *a = 0; }
Available_(n) unsigned n; { char *p; if (p = malloc(n)) free(p); return p != 0; }
_m2body() { }
