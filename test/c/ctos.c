/* OS-9 の機能のテスト: fork・パイプ・シグナル・モジュール */
#include <stdio.h>
#include <module.h>
#include <os9.h>
#include <errno.h>
int got;
hand(s) { got = s; }
main(argc, argv) char **argv;
{
    int pid, st, p, sv; char b[80]; char *m; struct registers r; struct modhdr *h; FILE *f;
    if (argc > 1) { printf("child %s\n", argv[1]); fflush(stdout); if (argv[1][0] == 's') { sleep(100); } exit(argc + 10); }
    pid = os9fork("ctos", 8, "a b c d\n", 1, 1, 0); printf("%d\n", wait(&st) == pid); printf("%d\n", st);
    p = open("/pipe", 3); sv = dup(1); close(1); dup(p); system("echo through a pipe"); close(1); dup(sv); close(sv); f = fdopen(p, "r"); fgets(b, 80, f); printf("got %s", b); fclose(f);
    intercept(hand); kill(getpid(), 77); printf("signal %d\n", got);
    pid = os9fork("ctos", 6, "sleep\n", 1, 1, 0); tsleep(20); kill(pid, 2); wait(&st); printf("killed %d\n", st);
    m = modload("dump", 1, 1); h = m; printf("%x %s\n", h->m_sync, strcpy(b, "") ? "ok" : ""); strhcpy(b, m + h->m_name); printf("%s\n", b); munlink(m);
    printf("%d %d\n", modlink("nomod", 0, 0) == -1, errno); printf("%d %d\n", open("nofile", 1), errno);
    r.rg_x = b; _os9(F_TIME, &r); printf("%d\n", b[1] >= 1 && b[1] <= 12); r.rg_a = 0; printf("%d\n", _os9(F_ID, &r) == 0 && r.rg_a == getpid());
    printf("%d\n", system("nosuchcommand >/nil >>/nil") != 0);
#asm
 ldd #1234
 std _got,y
#endasm
    printf("%d\n", got);
}
