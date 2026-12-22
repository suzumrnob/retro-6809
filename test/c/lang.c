/* 言語の機能のテスト。gcc でも同じ結果になるように書く */
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <setjmp.h>
#include <ctype.h>
#define MAX(a,b) ((a)>(b)?(a):(b))
#define N 5
#define STR(x) #x
#define CAT(a,b) a##b
#if N > 4 && defined(MAX) && !defined(NOPE)
#define OKAY "okay"
#else
#error bad
#endif
typedef struct point { int x, y; } POINT;
struct node { struct node *next; char *name; int val; POINT p; char tag[4]; };
union u { short i; char c[2]; struct node *np; };
enum color { RED, GREEN = 5, BLUE };
static int tbl[3][4] = { {1,2,3,4}, {5,6}, {9,10,11,12} };
char *names[] = { "one", "two", "three", 0 };
char msg[] = "global message", fixed[10] = "abc";
POINT pts[] = { {1,2}, {3,4}, {5} };
struct node root = { 0, "root", 42, {7,8}, "xyz" };
int *ip = &tbl[1][1];
char *cp = msg + 7;
int add(), sub();
int (*ops[2])() = { add, sub };
long big = 100000L;
unsigned char uc = 200;
char sc = -56;
static jmp_buf jb;

int add(a, b) int a, b; { return a + b; }
int sub(int a, int b) { return a - b; }
int fact(n) { return n <= 1 ? 1 : n * fact(n - 1); }
long lfact(int n) { return n <= 1 ? 1L : n * lfact(n - 1); }
int counter() { static int c = 10; return c++; }
struct node *mk(name, v, nx) char *name; int v; struct node *nx;
{
    struct node *p;
    p = (struct node *)malloc(sizeof(struct node));
    p->next = nx; p->name = name; p->val = v; p->p.x = v * 2; p->p.y = -v; strcpy(p->tag, "t");
    p->tag[1] = '0' + v; p->tag[2] = 0;
    return p;
}
int icmp(a, b) const void *a, *b; { return *(int *)a - *(int *)b; }
void hop(n) { if (n == 0) longjmp(jb, 7); hop(n - 1); }
int sw(n)
{
    int r = 0;
    switch (n) {
    case 1: r += 1;
    case 2: r += 2; break;
    case 'A': r = 65; break;
    case -3: return -33;
    default: r = 99;
    }
    return r;
}
void conv(char c, unsigned char u, short s, long l, unsigned x) { printf("%d %d %d %ld %u\n", c, u, s, l, x); }

int main()
{
    int i, j, k, a[N], *p; char buf[80], *s; struct node *l, *q, t; union u un; POINT pt, *pp; long lo; unsigned u;
    static char line[] = { 'h', 'i', 0 };
    char loc[] = "local array"; int la[4] = { 1, 2, 3 };
    puts(OKAY); puts(STR(a + b)); i = 3; printf("%d\n", CAT(i, ) + MAX(i, 9));
    for (i = 0; i < 3; i++) { for (j = 0; j < 4; j++) printf("%d ", tbl[i][j]); printf("\n"); }
    for (i = 0; names[i]; i++) printf("%s:%c ", names[i], *(names[i] + 1)); printf("%s %s %s\n", msg, cp, fixed);
    printf("%d %d %d %d %s\n", pts[1].x, pts[1].y, pts[2].y, root.p.y, root.tag);
    printf("%d %d %d\n", *ip, ip[1], ip[-1]);
    printf("%d %d %d\n", (*ops[0])(5, 3), ops[1](5, 3), fact(7)); printf("%ld %ld\n", lfact(12), big * 3 / 7);
    printf("%d %d ", counter(), 0); counter(); printf("%d\n", counter());
    l = 0; for (i = 0; i < 4; i++) l = mk(names[i % 3], i, l);
    for (q = l; q; q = q->next) printf("%s=%d(%d,%d,%s) ", q->name, q->val, q->p.x, q->p.y, q->tag); printf("\n");
    t = *l; t.val++; pt = t.p; pp = &pt; pp->x += 100; printf("%d %d %d %s\n", t.val, l->val, pp->x, t.name);
    while (l) { q = l->next; free(l); l = q; }
    un.i = 0x1234; printf("%x\n", un.c[0] + un.c[1]); printf("%d %d %d\n", RED, GREEN, BLUE);
    for (i = 0; i < N; i++) a[i] = (i * 7 + 3) % 5; qsort(a, N, sizeof(int), icmp); for (p = a; p < a + N;) printf("%d ", *p++); printf("%d\n", (int)(p - a));
    if ((i = setjmp(jb)) == 0) { hop(5); printf("no\n"); } else printf("jumped %d\n", i);
    printf("%d %d %d %d %d\n", sw(1), sw(2), sw('A'), sw(-3), sw(50));
    conv(-5, 250, -300, -70000L, 60000);
    i = 0; do { if (i == 2) continue; if (i == 5) break; printf("%d", i); } while (++i < 10); printf("\n");
    for (i = 0, j = 10; i < j; i++, j--); printf("%d %d\n", i, j);
    i = 0; again: if (i++ < 3) goto again; printf("%d\n", i);
    s = buf; s += strlen(strcpy(s, "copy")); strcat(buf, "cat"); printf("%s %d %d %d\n", buf, (int)(s - buf), strcmp("abc", "abd") < 0, strncmp("abcx", "abcy", 3));
    printf("%s|%10s|%-10s|%.3s|%c|%%|%5c|\n", "str", "right", "left", "precise", 'q', 'z');
    printf("%d %d %d\n", sc == (char)200, uc == 200, sc < 0); printf("%s %s %d %d\n", line, loc, la[2], la[3]);
    lo = 1; for (i = 0; i < 20; i++) lo = lo * 3 % 1000003; printf("%ld %lx %08lx %lu\n", lo, lo, lo, lo * 4000);
    u = 50000; printf("%u %u %u\n", u / 7, u % 7, u >> 3); lo = -123456; printf("%ld %ld %ld\n", lo / 100, lo % 100, lo >> 4);
    i = 5; i = i++ + ++i > 0; j = (k = 4, k * 2); printf("%d %d\n", i, j); i = 3; i <<= 2; i |= 1; i ^= 5; i %= 6; printf("%d\n", i);
    i = 10; k = i > 5 && (j = 7) || (j = 9); printf("%d %d %d\n", k, j, !i); a[i = 2] = 5; a[i]++; a[i] *= 3; --a[i]; printf("%d\n", a[2]);
    p = &a[1]; *p++ = 11; *p = 22; ++*p; (*p)--; printf("%d %d\n", a[1], a[2]); s = "auto"; while (*s) putchar(toupper(*s++)); putchar('\n');
    { int i = 77; { int i = 88; printf("%d ", i); } printf("%d\n", i); }
    printf("%d %d %d\n", (int)sizeof(POINT) == 2 * (int)sizeof(int), (int)sizeof(buf), (int)sizeof(loc)); printf("%d %ld\n", atoi("  -123x"), atol("7654321"));
    i = sscanf("12 abc 7f 99999", "%d %s %x %ld", &i, buf, &u, &lo) * 100; printf("%d %s %u %ld\n", i, buf, u, lo);
    sprintf(buf, "%03d-%s", 7, "bond"); puts(buf); p = &i; i = 4; printf("%d %d\n", *p * *p, 7 / *p); printf("%d\n", "hello"[1]); printf("%d %d\n", isdigit('5') != 0, isalpha('5') != 0);
    s = (char *)calloc(10, 2); for (i = j = 0; i < 20; i++) j |= s[i]; s = (char *)realloc(s, 300); printf("%d %d\n", j, s != 0);
    for (i = 0; i < 200; i++) { s = (char *)malloc(i + 1); if (!s) { printf("out %d\n", i); break; } memset(s, i, i + 1); if (i % 3) free(s); } printf("%d\n", i);
    return 0;
}
