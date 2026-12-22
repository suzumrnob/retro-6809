/* edit: 画面で直すエディター (RETRO OS-9 用、C で書いたもの) */
#include <stdio.h>
#include <string.h>
#define MAXL 700
#define ROWS 23
#define COLS 79
char *ln[MAXL];
int nl, top, cx, cy, lft, dirty;
char cur[256];
int curn;                       /* 編集中の行。-1 はなし */
char *fname, opts[32], sopts[32], clip[256];
char *malloc();

intr(n) { }
out(s) char *s; { write(1, s, strlen(s)); }
pos(y, x) { char b[8]; b[0] = 27; b[1] = '='; b[2] = y + 32; b[3] = x + 32; write(1, b, 4); }
eol() { write(1, "\033T", 2); }
quit(n) { setstat(0, 0, sopts); pos(24, 0); eol(); exit(n); }
char *save(s) char *s;
{
    char *p;
    if ((p = malloc(strlen(s) + 1)) == 0) { status("Out of memory"); tsleep(90); return 0; }
    return strcpy(p, s);
}
status(m) char *m;
{
    char b[90];
    sprintf(b, "\033[7m %-15.15s line %-4d col %-3d %-42.42s\033[0m", fname, cy + 1, cx + 1, m);
    pos(24, 0); out(b);
}
char *text(n) { return n == curn ? cur : ln[n]; }
show(n)
{
    char *s; int k;
    if (n < top || n >= top + ROWS) return;
    pos(n - top, 0);
    if (n < nl) { s = text(n); if ((k = strlen(s)) > lft) write(1, s + lft, k - lft > COLS ? COLS : k - lft); }
    eol();
}
all() { int i; for (i = top; i < top + ROWS; i++) show(i); }
/* 編集中の行をしまう */
put()
{
    char *p;
    if (curn < 0) return;
    if (strcmp(cur, ln[curn])) { if ((p = save(cur)) == 0) return; free(ln[curn]); ln[curn] = p; dirty = 1; }
    curn = -1;
}
get() { if (curn != cy) { put(); curn = cy; strcpy(cur, ln[cy]); } }
insl(n, s) char *s;
{
    int i; char *p;
    if (nl >= MAXL) { status("Too many lines"); tsleep(90); return 0; }
    if ((p = save(s)) == 0) return 0;
    for (i = nl; i > n; i--) ln[i] = ln[i - 1];
    ln[n] = p; nl++; dirty = 1;
    return 1;
}
dell(n) { int i; free(ln[n]); nl--; for (i = n; i < nl; i++) ln[i] = ln[i + 1]; if (nl == 0) insl(0, ""); dirty = 1; }
loadf()
{
    FILE *f; char b[256]; int k;
    if (f = fopen(fname, "r")) {
        while (fgets(b, 250, f)) { k = strlen(b); if (k && b[k - 1] == '\n') b[k - 1] = 0; if (!insl(nl, b)) break; }
        fclose(f);
    }
    if (nl == 0) insl(0, "");
    dirty = 0;
}
savef()
{
    FILE *f; int i;
    put();
    if ((f = fopen(fname, "w")) == 0) { status("Cannot write the file"); tsleep(90); return 0; }
    for (i = 0; i < nl; i++) { fputs(ln[i], f); putc('\n', f); }
    if (fclose(f)) { status("Disk full"); tsleep(90); return 0; }
    dirty = 0;
    return 1;
}
key() { char c; if (read(0, &c, 1) != 1) return 3; return c & 255; }
ask(q, b) char *q, *b;
{
    int n, c;
    n = 0; b[0] = 0;
    for (;;) {
        char m[60]; sprintf(m, "%s %s_", q, b); status(m);
        c = key();
        if (c == 13) return n;
        if (c == 27 || c == 3) return -1;
        if (c == 8) { if (n) b[--n] = 0; } else if (c >= ' ' && n < 30) { b[n++] = c; b[n] = 0; }
    }
}
fix()
{
    int k, r;
    r = 0;
    if (cy < 0) cy = 0;
    if (cy >= nl) cy = nl - 1;
    k = strlen(text(cy));
    if (cx > k) cx = k;
    if (cx < 0) cx = 0;
    if (cy < top || cy >= top + ROWS) { top = cy - ROWS / 2; if (top < 0) top = 0; r = 1; }
    if (cx < lft || cx >= lft + COLS) { lft = cx < COLS ? 0 : cx - COLS / 2; r = 1; }
    if (r) all();
}
main(argc, argv) char **argv;
{
    int c, i, k; char b[40], *m, *p; static char fnd[40];
    if (argc < 2) { printf("Use: edit file\n"); exit(1); }
    fname = argv[1]; curn = -1;
    getstat(0, 0, sopts); getstat(0, 0, opts);
    for (i = 4; i < 32; i++) opts[i] = 0;
    setstat(0, 0, opts); intercept(intr);
    out("\032\033GE;"); loadf(); all();
    m = "^S save ^Q quit ^F find ^K cut ^Y paste";
    for (;;) {
        fix(); status(m); pos(cy - top, cx - lft);
        c = key(); k = strlen(text(cy));
        switch (c) {
        case 28: if (cx < k) cx++; else if (cy < nl - 1) { cy++; cx = 0; } break;
        case 29: if (cx) cx--; else if (cy) { cy--; cx = 250; } break;
        case 30: cy--; break;
        case 31: cy++; break;
        case 18: cy -= ROWS - 1; break;
        case 22: case 14: cy += ROWS - 1; break;
        case 1: cx = 0; break;
        case 5: cx = 250; break;
        case 20: cy = 0; cx = 0; break;
        case 2: cy = nl - 1; break;
        case 13:
            get();
            if (insl(cy + 1, cur + cx)) { cur[cx] = 0; put(); for (i = 0; ln[cy][i] == ' '; i++); show(cy); cy++; cx = 0; if (i && i < 60) { get(); if (strlen(cur) + i < 250) { for (k = strlen(cur); k >= 0; k--) cur[k + i] = cur[k]; while (cx < i) cur[cx++] = ' '; } } for (i = cy; i < top + ROWS; i++) show(i); }
            break;
        case 8:
            if (cx) { get(); strcpy(cur + cx - 1, cur + cx); cx--; show(cy); dirty = 1; }
            else if (cy && k + strlen(ln[cy - 1]) < 250) { put(); cy--; get(); cx = strlen(cur); strcat(cur, ln[cy + 1]); dell(cy + 1); for (i = cy; i < top + ROWS; i++) show(i); }
            break;
        case 127: case 4:
            if (cx < k) { get(); strcpy(cur + cx, cur + cx + 1); show(cy); dirty = 1; }
            else if (cy < nl - 1 && k + strlen(ln[cy + 1]) < 250) { get(); strcat(cur, ln[cy + 1]); dell(cy + 1); for (i = cy; i < top + ROWS; i++) show(i); }
            break;
        case 11: put(); strcpy(clip, ln[cy]); dell(cy); for (i = cy; i < top + ROWS; i++) show(i); cx = 0; break;
        case 25: put(); if (insl(cy, clip)) { for (i = cy; i < top + ROWS; i++) show(i); cy++; } break;
        case 6:
            if ((i = ask("Find:", b)) < 0) break;
            if (i) strcpy(fnd, b);
            put();
            for (i = 0; i <= nl; i++) {
                k = (cy + i) % nl; p = ln[k];
                if (i == 0) { if (strlen(p) <= cx) continue; p += cx + 1; }
                for (; *p; p++) if (*p == fnd[0] && !strncmp(p, fnd, strlen(fnd))) { cy = k; cx = p - ln[k]; goto found; }
            }
            status("Not found"); tsleep(60);
        found: break;
        case 19: if (savef()) { status("Saved"); tsleep(30); } break;
        case 3: case 17:
            put();
            if (dirty) { status("Save changes? (Y/N, ESC = go back)"); c = key() & 0x5f; if (c == 'Y') { if (!savef()) break; } else if (c != 'N') break; }
            quit(0);
        case 9: do { get(); if (strlen(cur) < 250) { for (i = strlen(cur); i >= cx; i--) cur[i + 1] = cur[i]; cur[cx++] = ' '; } else break; } while (cx % 4); show(cy); dirty = 1; break;
        case 12: out("\032"); all(); break;
        default:
            if (c >= ' ' && k < 250) { get(); for (i = k; i >= cx; i--) cur[i + 1] = cur[i]; cur[cx++] = c; dirty = 1; if (cx == k + 1 && cx - lft < COLS) { b[0] = c; write(1, b, 1); } else show(cy); }
        }
    }
}
