static one(ch) { char c; c = ch; write(1, &c, 1); }
Read_(p) char *p; { char o[32], n[32]; int i; getstat(0, 0, o); for (i = 0; i < 32; i++) n[i] = o[i]; n[4] = 0; n[12] = 0; setstat(0, 0, n); if (read(0, p, 1) != 1) *p = 0; setstat(0, 0, o); }
BusyRead_(p) char *p; { char b[4]; *p = 0; if (getstat(1, 0, b) >= 0) Read_(p); }
Write_(c) { one(c); if (c == 13) one(10); }
WriteLn_() { Write_(13); }
WriteString_(s, h) char *s; unsigned h; { unsigned i; for (i = 0; i <= h && s[i]; i++); write(1, s, i); }
ClearScreen_() { write(1, "\032\033GE;", 5); }
GotoXY_(x, y) { char b[4]; b[0] = 27; b[1] = '='; b[2] = y + 32; b[3] = x + 32; write(1, b, 4); }
Color_(c) { static char t[8] = { '0', '4', '1', '5', '2', '6', '3', '7' }; char b[5]; b[0] = 27; b[1] = '['; b[2] = '3'; b[3] = t[c & 7]; b[4] = 'm'; write(1, b, 5); }
_m2body() { }
