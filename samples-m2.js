// Modula-2 のサンプル。1 つの窓に、いくつもの MODULE を続けて書ける（それぞれ別の OS-9 モジュールになる）
const SAMPLES_M2=[
{name:'ハローワールド',file:'Hello',src:`MODULE Hello;
FROM InOut IMPORT WriteString, WriteInt, WriteLn;
VAR i: INTEGER;
BEGIN
  WriteString("Hello from Modula-2 on OS-9!"); WriteLn;
  FOR i := 1 TO 10 DO
    WriteInt(i * i, 5)
  END;
  WriteLn
END Hello.
`},
{name:'MODULE を分ける（DEFINITION と IMPLEMENTATION）',file:'Calc',src:`(* 3 つの部分からできている。Stacks と Calc は別々の OS-9 モジュールになり、
   実行を始めるときに、名前でさがしてつながれる (動的リンク)。
   Calc は、逆ポーランド記法の電卓。空の行で終わり *)

DEFINITION MODULE Stacks;
  TYPE Stack;                          (* 中身は外から見えない *)
  PROCEDURE Create(VAR s: Stack);
  PROCEDURE Push(VAR s: Stack; x: INTEGER);
  PROCEDURE Pop(VAR s: Stack): INTEGER;
  PROCEDURE Empty(s: Stack): BOOLEAN;
END Stacks.

IMPLEMENTATION MODULE Stacks;
  FROM Storage IMPORT ALLOCATE, DEALLOCATE;
  TYPE Stack = POINTER TO Cell;
       Cell = RECORD value: INTEGER; next: Stack END;

  PROCEDURE Create(VAR s: Stack);
  BEGIN s := NIL END Create;

  PROCEDURE Push(VAR s: Stack; x: INTEGER);
  VAR c: Stack;
  BEGIN
    NEW(c); c^.value := x; c^.next := s; s := c
  END Push;

  PROCEDURE Pop(VAR s: Stack): INTEGER;
  VAR c: Stack; x: INTEGER;
  BEGIN
    IF s = NIL THEN RETURN 0 END;
    c := s; x := c^.value; s := c^.next; DISPOSE(c);
    RETURN x
  END Pop;

  PROCEDURE Empty(s: Stack): BOOLEAN;
  BEGIN RETURN s = NIL END Empty;
END Stacks.

MODULE Calc;
  FROM InOut IMPORT ReadLine, WriteString, WriteInt, WriteLn;
  IMPORT Stacks;
  VAR line: ARRAY [0..79] OF CHAR; i: CARDINAL; n: INTEGER; s: Stacks.Stack; ch: CHAR;
BEGIN
  WriteString("Reverse Polish calculator.  Example: 3 4 + 5 *"); WriteLn;
  Stacks.Create(s);
  LOOP
    WriteString("> "); ReadLine(line);
    IF line[0] = 0C THEN EXIT END;
    i := 0;
    WHILE (i <= HIGH(line)) & (line[i] # 0C) DO
      ch := line[i];
      CASE ch OF
        "0".."9":
          n := 0;
          WHILE (line[i] >= "0") & (line[i] <= "9") DO
            n := n * 10 + INTEGER(ORD(line[i]) - ORD("0")); INC(i)
          END;
          DEC(i); Stacks.Push(s, n)
      | "+": Stacks.Push(s, Stacks.Pop(s) + Stacks.Pop(s))
      | "*": Stacks.Push(s, Stacks.Pop(s) * Stacks.Pop(s))
      | "-": n := Stacks.Pop(s); Stacks.Push(s, Stacks.Pop(s) - n)
      | "/": n := Stacks.Pop(s); Stacks.Push(s, Stacks.Pop(s) DIV n)
      ELSE (* 空白など *)
      END;
      INC(i)
    END;
    WHILE NOT Stacks.Empty(s) DO WriteInt(Stacks.Pop(s), 8) END; WriteLn
  END
END Calc.
`},
{name:'動的ロード（名前で部品を読み込む）',file:'Talk',run:'Talk English; Talk Japanese; Talk French',src:`(* Talk は、English も Japanese も IMPORT していない。
   打った名前の MODULE を、実行中に Loader で読み込み、手続き Greet をさがして呼ぶ。
   新しい部品を足しても、Talk はコンパイルし直さなくてよい *)

DEFINITION MODULE English;
  PROCEDURE Greet(n: INTEGER);
END English.

IMPLEMENTATION MODULE English;
  FROM InOut IMPORT WriteString, WriteLn;
  PROCEDURE Greet(n: INTEGER);
  BEGIN
    WHILE n > 0 DO WriteString("Good morning! "); DEC(n) END; WriteLn
  END Greet;
BEGIN
  WriteString("[English is ready] ")
END English.

DEFINITION MODULE Japanese;
  PROCEDURE Greet(n: INTEGER);
END Japanese.

IMPLEMENTATION MODULE Japanese;
  FROM InOut IMPORT WriteString, WriteLn;
  PROCEDURE Greet(n: INTEGER);
  BEGIN
    WHILE n > 0 DO WriteString("OHAYOU GOZAIMASU! "); DEC(n) END; WriteLn
  END Greet;
BEGIN
  WriteString("[Japanese is ready] ")
END Japanese.

MODULE Talk;
  FROM InOut IMPORT WriteString, WriteLn;
  FROM OS9 IMPORT GetArg;
  FROM Loader IMPORT Module, Load, Lookup;
  VAR name: ARRAY [0..29] OF CHAR; m: Module; ok: BOOLEAN;
      greet: PROCEDURE (INTEGER);
BEGIN
  GetArg(1, name);
  Load(name, m, ok);
  IF ok THEN Lookup(m, "Greet", greet, ok) END;
  IF ok THEN greet(2)
  ELSE WriteString("I do not know "); WriteString(name); WriteLn
  END
END Talk.
`},
{name:'コルーチン（かわりばんこに動く）',file:'Corout',src:`MODULE Corout;
(* 作る側と使う側が、TRANSFER で互いに切り替わる *)
FROM SYSTEM IMPORT PROCESS, NEWPROCESS, TRANSFER, ADR, WORD;
FROM InOut IMPORT WriteString, WriteInt, WriteLn;
CONST Size = 400;
VAR main, producer, consumer: PROCESS;
    wsp1, wsp2: ARRAY [1..Size] OF WORD;
    buffer: INTEGER;

PROCEDURE Produce;
VAR i: INTEGER;
BEGIN
  FOR i := 1 TO 5 DO
    buffer := i * i;
    WriteString("made "); WriteInt(buffer, 3);
    TRANSFER(producer, consumer)
  END;
  WriteString("no more"); WriteLn;
  TRANSFER(producer, main)
END Produce;

PROCEDURE Consume;
VAR sum: INTEGER;
BEGIN
  sum := 0;
  LOOP
    sum := sum + buffer;
    WriteString("   used it, sum is"); WriteInt(sum, 4); WriteLn;
    TRANSFER(consumer, producer)
  END
END Consume;

BEGIN
  NEWPROCESS(Produce, ADR(wsp1), Size * 2, producer);
  NEWPROCESS(Consume, ADR(wsp2), Size * 2, consumer);
  TRANSFER(main, producer);
  WriteString("back in the main program"); WriteLn
END Corout.
`},
{name:'ヒルベルト曲線（グラフィックス）',file:'Hilbert',src:`MODULE Hilbert;
(* 互いに呼び合う 4 つの手続きで描く *)
IMPORT Graph, Terminal;
CONST Order = 5; H = 6;
VAR x, y, c: INTEGER;

PROCEDURE Go(dx, dy: INTEGER);
VAR nx, ny: INTEGER;
BEGIN
  nx := x + dx * H * 2; ny := y + dy * H;
  Graph.Line(x, y, nx, ny, CARDINAL(c MOD 7 + 1));
  x := nx; y := ny; INC(c, 1)
END Go;

PROCEDURE A(i: INTEGER);
BEGIN IF i > 0 THEN D(i-1); Go(-1, 0); A(i-1); Go(0, 1); A(i-1); Go(1, 0); B(i-1) END END A;
PROCEDURE B(i: INTEGER);
BEGIN IF i > 0 THEN C(i-1); Go(0, -1); B(i-1); Go(1, 0); B(i-1); Go(0, 1); A(i-1) END END B;
PROCEDURE C(i: INTEGER);
BEGIN IF i > 0 THEN B(i-1); Go(1, 0); C(i-1); Go(0, -1); C(i-1); Go(-1, 0); D(i-1) END END C;
PROCEDURE D(i: INTEGER);
BEGIN IF i > 0 THEN A(i-1); Go(0, 1); D(i-1); Go(-1, 0); D(i-1); Go(0, -1); C(i-1) END END D;

BEGIN
  Terminal.ClearScreen; Graph.Clear;
  x := 510; y := 6; c := 0;
  A(Order)
END Hilbert.
`},
{name:'8 つのクイーン（配列と再帰）',file:'Queens',src:`MODULE Queens;
FROM InOut IMPORT Write, WriteString, WriteCard, WriteLn;
TYPE Row = [1..8];
VAR a: ARRAY Row OF BOOLEAN; b: ARRAY [2..16] OF BOOLEAN; c: ARRAY [-7..7] OF BOOLEAN;
    x: ARRAY Row OF Row; count: CARDINAL; i, j: INTEGER;

PROCEDURE Print;
VAR r, k: Row;
BEGIN
  FOR r := 1 TO 8 DO
    FOR k := 1 TO 8 DO
      IF x[k] = r THEN WriteString(" Q") ELSE WriteString(" .") END
    END;
    WriteLn
  END
END Print;

PROCEDURE Try(i: INTEGER);
VAR j: INTEGER;
BEGIN
  FOR j := 1 TO 8 DO
    IF a[j] & b[i+j] & c[i-j] THEN
      x[i] := j; a[j] := FALSE; b[i+j] := FALSE; c[i-j] := FALSE;
      IF i < 8 THEN Try(i + 1)
      ELSE INC(count); IF count = 1 THEN Print END
      END;
      a[j] := TRUE; b[i+j] := TRUE; c[i-j] := TRUE
    END
  END
END Try;

BEGIN
  FOR i := 1 TO 8 DO a[i] := TRUE END;
  FOR i := 2 TO 16 DO b[i] := TRUE END;
  FOR i := -7 TO 7 DO c[i] := TRUE END;
  count := 0;
  Try(1);
  WriteCard(count, 1); WriteString(" solutions"); WriteLn
END Queens.
`},
{name:'言葉の数（二分木とファイル）',file:'Words',run:'Words /h0/SYS/help',src:`MODULE Words;
(* ファイルの言葉を数えて、辞書の順に並べる *)
FROM InOut IMPORT WriteString, WriteCard, WriteLn;
FROM Storage IMPORT ALLOCATE;
FROM Strings IMPORT CompareStr;
FROM OS9 IMPORT GetArg;
IMPORT FileSystem;
TYPE Name = ARRAY [0..11] OF CHAR;
     Tree = POINTER TO Node;
     Node = RECORD word: Name; count: CARDINAL; left, right: Tree END;
VAR root: Tree; f: FileSystem.File; ch: CHAR; w: Name; n, col: CARDINAL;
    path: ARRAY [0..39] OF CHAR;

PROCEDURE Enter(VAR t: Tree);
VAR r: INTEGER;
BEGIN
  IF t = NIL THEN
    NEW(t);
    WITH t^ DO word := w; count := 1; left := NIL; right := NIL END
  ELSE
    r := CompareStr(w, t^.word);
    IF r < 0 THEN Enter(t^.left) ELSIF r > 0 THEN Enter(t^.right)
    ELSE INC(t^.count) END
  END
END Enter;

PROCEDURE List(t: Tree);
BEGIN
  IF t # NIL THEN
    List(t^.left);
    IF t^.count > 1 THEN
      WriteCard(t^.count, 4); WriteString(" "); WriteString(t^.word);
      INC(col);
      IF col MOD 5 = 0 THEN WriteLn ELSE
        n := 0; WHILE (n < 12) & (t^.word[n] # 0C) DO INC(n) END;
        WHILE n < 11 DO WriteString(" "); INC(n) END
      END
    END;
    List(t^.right)
  END
END List;

BEGIN
  GetArg(1, path);
  FileSystem.Lookup(f, path, FALSE);
  IF f.res = FileSystem.notdone THEN WriteString("cannot open "); WriteString(path); WriteLn; HALT END;
  root := NIL; n := 0; col := 0;
  REPEAT
    FileSystem.ReadChar(f, ch); ch := CAP(ch);
    IF (ch >= "A") & (ch <= "Z") THEN
      IF n < 11 THEN w[n] := ch; INC(n) END
    ELSIF n > 0 THEN w[n] := 0C; Enter(root); n := 0
    END
  UNTIL f.eof;
  FileSystem.Close(f);
  List(root); WriteLn
END Words.
`},
{name:'小数の表（REAL）',file:'Table',src:`MODULE Table;
FROM InOut IMPORT WriteString, WriteLn;
FROM RealInOut IMPORT WriteReal, WriteFix, WriteLongReal;
FROM MathLib0 IMPORT sin, cos, sqrt, exp, arctan;
VAR x: REAL;
BEGIN
  WriteString("     x      sin x      cos x     sqrt x          exp x"); WriteLn;
  x := 0.0;
  WHILE x < 3.3 DO
    WriteFix(x, 6, 2); WriteFix(sin(x), 11, 5); WriteFix(cos(x), 11, 5);
    WriteFix(sqrt(x), 11, 5); WriteReal(exp(x), 15); WriteLn;
    x := x + 0.4
  END;
  WriteString("pi ="); WriteLongReal(4.0 * LONG(arctan(1.0)), 11, 7); WriteLn
END Table.
`}];
