/* ファイルの入出力のテスト */
#include <stdio.h>
#include <string.h>
#define LINES 100
main(argc, argv) int argc; char *argv[];
{
    FILE *f, *g; int i, n, c; long p; char b[80]; int w[10];
    if ((f = fopen("ct1", "w")) == NULL) { printf("cannot create\n"); exit(1); }
    for (i = 0; i < LINES; i++) fprintf(f, "line %d of %d\n", i, LINES);
    printf("%ld\n", ftell(f)); fclose(f);
    f = fopen("ct1", "r"); n = 0; while (fgets(b, 80, f)) { if (n == 57) printf("%s", b); n++; } printf("%d %d\n", n, feof(f) != 0);
    fseek(f, 700L, 0); fgets(b, 80, f); printf("%s", b); p = ftell(f); fgets(b, 80, f); fseek(f, p, 0); fgets(b, 80, f); printf("%ld %s", p, b);
    rewind(f); c = getc(f); ungetc(c, f); printf("%c%c\n", getc(f), getc(f)); fclose(f);
    f = fopen("ct1", "a"); fprintf(f, "appended\n"); fclose(f); f = fopen("ct1", "r"); g = fopen("ct2", "w"); n = 0; while ((c = getc(f)) != EOF) { putc(c, g); n++; } fclose(f); fclose(g); printf("%d\n", n);
    f = fopen("ct2", "r+"); fseek(f, 5L, 0); fprintf(f, "X"); fseek(f, -9L, 2); fgets(b, 80, f); printf("%s", b); rewind(f); fgets(b, 80, f); printf("%s", b); fclose(f);
    for (i = 0; i < 10; i++) w[i] = i * i; f = fopen("ct2", "w"); fwrite(w, sizeof(int), 10, f); fclose(f); for (i = 0; i < 10; i++) w[i] = 0; f = fopen("ct2", "r"); n = fread(w, sizeof(int), 10, f); printf("%d %d %d\n", n, w[3], w[9]); n = fread(w, sizeof(int), 10, f); printf("%d\n", n); fclose(f);
    printf("%d %d\n", unlink("ct1"), unlink("ct2")); printf("%d\n", fopen("nofile", "r") == NULL);
    n = 0; while (gets(b)) { n++; printf("%d<%s>\n", n, b); } printf("bye\n");
}
