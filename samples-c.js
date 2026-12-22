// C のサンプル。OS-9 の C と同じく、改行 \n は 0DH
const SAMPLES_C=[
{name:'ハローワールド',file:'hello',src:`/* はじめの C。関数の形は K&R でも ANSI でもよい */
#include <stdio.h>

main(argc, argv)
int argc;
char *argv[];
{
    int i;

    printf("Hello, world from C on OS-9!\\n");
    for (i = 1; i < argc; i++)
        printf("argument %d: %s\\n", i, argv[i]);
}
`},
{name:'素数',file:'primes',src:`/* エラトステネスのふるい */
#include <stdio.h>
#define SIZE 4000

char flags[SIZE + 1];

main()
{
    register int i, k;
    int count;

    count = 0;
    for (i = 2; i <= SIZE; i++)
        flags[i] = 1;
    for (i = 2; i <= SIZE; i++)
        if (flags[i]) {
            printf("%5d", i);
            if (++count % 16 == 0)
                putchar('\\n');
            for (k = i + i; k <= SIZE; k += i)
                flags[k] = 0;
        }
    printf("\\n%d primes\\n", count);
}
`},
{name:'関数の表（小数）',file:'table',src:`/* double の計算。有効な桁は 9 桁ほど */
#include <stdio.h>
#include <math.h>

main()
{
    double x;

    printf("   x      sin x      cos x      sqrt x     exp x\\n");
    for (x = 0.0; x <= 3.2; x += 0.4)
        printf("%5.2f %10.6f %10.6f %10.6f %10.4f\\n",
               x, sin(x), cos(x), sqrt(x), exp(x));
    printf("pi = %.8f\\n", 4.0 * atan(1.0));
}
`},
{name:'グラフを描く',file:'plot',src:`/* 画面装置の絵の命令 ESC G で、波を描く (640x200、8 色) */
#include <stdio.h>
#include <math.h>
#define ESC 27

line(x1, y1, x2, y2, c)
{
    printf("%cGL %d,%d,%d,%d,%d;", ESC, x1, y1, x2, y2, c);
}

main()
{
    int x, y, py, c;

    printf("\\032%cGE;", ESC);
    line(0, 100, 639, 100, 7);
    for (c = 1; c <= 3; c++) {
        py = 100;
        for (x = 0; x < 640; x += 8) {
            y = 100 - (int)(sin(x / 50.0 * c) * (90 - c * 20));
            if (x)
                line(x - 8, py, x, y, c * 2);
            py = y;
        }
    }
    printf("\\n");
}
`},
{name:'言葉を数える（パイプで使う）',file:'words',run:'list /h0/SYS/help ! words',src:`/* 標準入力の行・言葉・文字を数える。  list ファイル ! words */
#include <stdio.h>

main()
{
    int c, in;
    long lines, words, chars;

    lines = words = chars = in = 0;
    while ((c = getchar()) != EOF) {
        chars++;
        if (c == '\\n')
            lines++;
        if (c == ' ' || c == '\\n' || c == '\\t')
            in = 0;
        else if (!in) {
            in = 1;
            words++;
        }
    }
    printf("%ld lines, %ld words, %ld characters\\n", lines, words, chars);
}
`},
{name:'ファイルの読み書きと構造体',file:'phone',run:'phone ichiro 0762-11-1111; phone jiro 0762-22-2222; phone',src:`/* 電話帳。 phone 名前 番号 で足し、 phone だけなら一覧 */
#include <stdio.h>
#include <string.h>

struct entry {
    char name[20];
    char tel[16];
};

main(argc, argv)
char **argv;
{
    struct entry e;
    FILE *fp;
    int n;

    if (argc == 3) {
        memset(&e, 0, sizeof(e));
        strncpy(e.name, argv[1], 19);
        strncpy(e.tel, argv[2], 15);
        if ((fp = fopen("phone.dat", "a")) == NULL) {
            printf("cannot open\\n");
            exit(1);
        }
        fwrite(&e, sizeof(e), 1, fp);
        fclose(fp);
        printf("added %s\\n", e.name);
        exit(0);
    }
    if ((fp = fopen("phone.dat", "r")) == NULL) {
        printf("no phone book yet\\n");
        exit(0);
    }
    n = 0;
    while (fread(&e, sizeof(e), 1, fp) == 1)
        printf("%3d  %-20s %s\\n", ++n, e.name, e.tel);
    fclose(fp);
}
`},
{name:'fork とパイプ',file:'family',src:`/* 親がパイプを作って子を 2 つ動かし、送られてきた行を読む */
#include <stdio.h>

main(argc, argv)
char **argv;
{
    int p, save, i, st;
    char line[80];
    FILE *fp;

    if (argc > 1) {                     /* 子 */
        for (i = 1; i <= 3; i++) {
            printf("child %s: message %d\\n", argv[1], i);
            fflush(stdout);
            sleep(1);
        }
        exit(0);
    }
    p = open("/pipe", 3);
    save = dup(1);                      /* 標準出力をパイプに付け替える */
    close(1);
    dup(p);
    os9fork("family", 2, "A\\n", 1, 1, 0);
    os9fork("family", 2, "B\\n", 1, 1, 0);
    close(1);
    dup(save);                          /* 元に戻す */
    close(save);

    fp = fdopen(p, "r");
    while (fgets(line, 80, fp) != NULL)
        printf("parent got: %s", line);
    while (wait(&st) != -1)
        ;
    printf("all children are done\\n");
}
`},
{name:'C から動的リンク',file:'dyn',run:'dyn english; dyn japanese; dyn dump',pre:'OS-9 動的リンク（部品を実行中に読み込む）',src:`/* モジュールを実行中に名前でさがし、なければ読み込んで呼び出す。
   部品 english・japanese は、アセンブラのサンプル「動的リンク」のもの
   （「コンパイルして実行」を押すと、それも一緒に入れます） */
#include <stdio.h>
#include <module.h>

main(argc, argv)
char **argv;
{
    char *mod, name[30];
    struct modhdr *h;

    if (argc < 2) {
        printf("Use: dyn module\\n");
        exit(1);
    }
    if ((mod = modlink(argv[1], 0, 0)) == (char *)-1)
        if ((mod = modload(argv[1], 0, 0)) == (char *)-1) {
            printf("cannot find %s\\n", argv[1]);
            exit(0);
        }
    h = (struct modhdr *)mod;
    strhcpy(name, mod + h->m_name);
    printf("%s: %u bytes at %x\\n", name, h->m_size, mod);

    if (h->m_tylan >> 4 == MT_SUBROUT)
        modcall(mod, 0);                /* 部品の入口を呼ぶ */
    else
        printf("(not a subroutine module)\\n");
    munlink(mod);
}
`}];
