/* basic09: 対話の画面。命令の中身と編集はページ側が受け持ち、手続きは別のプロセスとして動かす */
#include <stdio.h>
#include <os9.h>
char prompt[4], buf[300], ans[300];
int out, kid;
intr(s) { if (kid > 0) kill(kid, s); }
send(k, s) register char *s;
{
    char pd[96]; struct registers r; int i;
    r.rg_a = getpid(); r.rg_x = pd; _os9(F_GPRDSC, &r);
    put(k); for (i = 40; i < 48; i++) put(pd[i]);
    while (*s && *s != '\n') put(*s++);
    put(13);
}
#asm
_put lda 3,s
 sta $FD30
 rts
_get clra
 ldb $FD30
 rts
#endasm
work(k, s) char *s;
{
    register char *p; int c, st;
    send(k, s);
    for (;;) {
        p = ans;
        while ((c = get()) && c != 13) if (p < ans + 298) *p++ = c;
        *p = 0;
        if (!c) break;
        p = ans + 1;
        switch (ans[0]) {
        case '=': strcat(p, "\n"); writeln(out, p, 250); break;
        case 'p': strcpy(prompt, p); break;
        case 'q': exit(0);
        case 'c': if (chdir(p) < 0) err(); break;
        case 'x': if (chxdir(p) < 0) err(); break;
        case 'f': if (*p) { if ((out = creat(p, 3)) < 0) { out = 1; err(); } } else if (out != 1) { close(out); out = 1; } break;
        case '!': strcat(p, "\n"); c = os9fork("shell", strlen(p), p, 1, 1, 0); if (c < 0) err(); else { kid = c; while (wait(&st) != c); kid = 0; } break;
        case 'r': strcat(p, "\n"); c = os9fork("/h0/SYS/b09run", strlen(p), p, 1, 1, 0); if (c < 0) err(); else { kid = c; while (wait(&st) != c); kid = 0; } break;
        }
    }
}
err()
{
    extern int errno; char b[20];
    sprintf(b, "ERROR #%03d\n", errno); writeln(1, b, 20);
}
main(argc, argv) char **argv;
{
    int n;
    out = 1; strcpy(prompt, "B:"); intercept(intr);
    puts("RETRO BASIC09 (compatible language, not Microware code)"); puts("Commands: LOAD SAVE LIST EDIT RUN DIR PACK KILL RENAME BYE"); fflush(stdout);
    work('I', argc > 1 ? argv[1] : "");
    for (;;) {
        write(1, prompt, 2);
        n = readln(0, buf, 250);
        if (n < 0) { writeln(1, "\n", 1); continue; }
        if (n == 0) { if (prompt[0] == 'E') { work('B', "q"); continue; } break; }
        if (buf[n - 1] == '\n') n--;
        buf[n] = 0;
        work('B', buf);
    }
}
