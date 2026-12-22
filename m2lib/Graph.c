static char b[50]; static int n;
static st(k) { b[0] = 27; b[1] = 'G'; b[2] = k; n = 3; }
static ad(v) { char t[6]; int i; unsigned u; if (v < 0) { b[n++] = '-'; u = -v; } else u = v; i = 0; do t[i++] = u % 10 + '0'; while (u /= 10); while (i) b[n++] = t[--i]; b[n++] = ','; }
static en() { b[n - 1] = ';'; write(1, b, n); }
Clear_() { write(1, "\033GE;", 4); }
Dot_(x, y, c) { st('P'); ad(x); ad(y); ad(c); en(); }
static f4(k, a, d, x, y, c) { st(k); ad(a); ad(d); ad(x); ad(y); ad(c); en(); }
Line_(a, d, x, y, c) { f4('L', a, d, x, y, c); }
Box_(a, d, x, y, c) { f4('B', a, d, x, y, c); }
Fill_(a, d, x, y, c) { f4('F', a, d, x, y, c); }
Circle_(x, y, r, c) { st('C'); ad(x); ad(y); ad(r); ad(c); en(); }
Paint_(x, y, c) { st('T'); ad(x); ad(y); ad(c); en(); }
_m2body() { }
