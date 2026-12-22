MODULE Libs;
FROM SYSTEM IMPORT PROCESS, NEWPROCESS, TRANSFER, ADR, WORD;
IMPORT InOut, RealInOut, MathLib0, FileSystem, OS9, Loader, Strings;
FROM InOut IMPORT WriteString, WriteLn, WriteInt, WriteCard, WriteLong, Write;
FROM RealInOut IMPORT WriteReal, WriteFix, WriteLongReal;
TYPE Rec = RECORD n: INTEGER; s: ARRAY [0..5] OF CHAR; r: REAL END;
VAR main, p1, p2: PROCESS; w1, w2: ARRAY [0..599] OF WORD; turn: INTEGER;
    r: REAL; lr: LONGREAL; f: FileSystem.File; ch: CHAR; a, b: Rec; i: INTEGER; ok: BOOLEAN; line: ARRAY [0..39] OF CHAR; len: LONGINT;
    m: Loader.Module; area: PROCEDURE (INTEGER): INTEGER; id, st: INTEGER; name: ARRAY [0..15] OF CHAR; n: CARDINAL;

PROCEDURE Ping;
VAR k: INTEGER;
BEGIN
  FOR k := 1 TO 3 DO WriteString("ping"); WriteInt(k, 2); Write(" "); TRANSFER(p1, p2) END;
  TRANSFER(p1, main)
END Ping;
PROCEDURE Pong;
VAR k: INTEGER;
BEGIN k := 10; LOOP WriteString("pong"); WriteInt(k, 3); Write(" "); INC(k); TRANSFER(p2, p1) END END Pong;

BEGIN
  NEWPROCESS(Ping, ADR(w1), 1200, p1); NEWPROCESS(Pong, ADR(w2), 1200, p2); TRANSFER(main, p1); WriteLn;
  r := 1.0 / 3.0; WriteReal(r, 14); WriteFix(r, 9, 4); WriteFix(-2.5, 8, 1); lr := 2.0; WriteLongReal(lr / 3.0, 14, 9); WriteLn;
  WriteFix(MathLib0.sqrt(2.0), 9, 5); WriteFix(MathLib0.sin(1.0) * MathLib0.sin(1.0) + MathLib0.cos(1.0) * MathLib0.cos(1.0), 9, 5); WriteFix(MathLib0.exp(MathLib0.ln(10.0)), 9, 4); WriteFix(4.0 * MathLib0.arctan(1.0), 9, 5); WriteInt(MathLib0.entier(-1.5), 4); WriteInt(TRUNC(MathLib0.real(7) * 1.5), 4);
  r := 2.5; r := r * r - 0.25; IF (r > 5.9) & (r <= 6.0) THEN WriteString(" ok") END; WriteFix(ABS(-r), 6, 1); WriteFix(FLOAT(3) + r, 6, 1); WriteLn;
  FileSystem.Create(f, "m2.dat"); FOR i := 1 TO 3 DO a.n := i; a.s := "rec"; a.s[3] := CHR(48 + i); a.s[4] := 0C; a.r := FLOAT(i) / 2.0; FileSystem.WriteBlock(f, a) END;
  FileSystem.SetPos(f, LONG(1 * SIZE(a))); FileSystem.ReadBlock(f, b); WriteInt(b.n, 1); Write(" "); WriteString(b.s); WriteFix(b.r, 5, 1); FileSystem.Length(f, len); WriteLong(len, 5); FileSystem.Close(f);
  FileSystem.Create(f, "m2.txt"); FileSystem.WriteString(f, "first line"); FileSystem.WriteLn(f); FileSystem.WriteString(f, "second"); FileSystem.WriteLn(f); FileSystem.Close(f);
  FileSystem.Lookup(f, "m2.txt", FALSE); FileSystem.ReadChar(f, ch); Write(" "); Write(ch); FileSystem.ReadLine(f, line); WriteString(line); Write("/"); FileSystem.ReadLine(f, line); WriteString(line); FileSystem.ReadLine(f, line); IF f.eof THEN WriteString(" eof") END; FileSystem.Close(f);
  FileSystem.Delete("m2.dat", ok); FileSystem.Delete("m2.txt", ok); FileSystem.Lookup(f, "m2.txt", FALSE); IF ok & (f.res = FileSystem.notdone) THEN WriteString(" gone") END; WriteLn;
  FOR n := 0 TO OS9.ArgCount() - 1 DO OS9.GetArg(n, name); WriteString(name); Write("|") END; WriteLn;
  OS9.Shell("echo from shell", st); WriteInt(st, 2); OS9.Fork("echo", "forked", id); OS9.Wait(i, st); IF (i = id) & (id > 0) THEN WriteString(" waited") END; WriteLn;
  Loader.Load("Shapes", m, ok); IF ok THEN Loader.Lookup(m, "Area", area, ok); IF ok THEN WriteInt(area(5), 5) END; Loader.Lookup(m, "Nope", area, ok); IF NOT ok THEN WriteString(" no Nope") END END;
  Loader.Load("NoSuch", m, ok); IF NOT ok THEN WriteString(" no module") END; WriteLn;
  InOut.WriteString("number? "); InOut.ReadInt(i); WriteInt(i * 2, 6); InOut.WriteString(" real? "); RealInOut.ReadReal(r); WriteFix(r, 8, 3); InOut.ReadString(name); WriteString(name); InOut.ReadLine(line); Write("<"); WriteString(line); Write(">"); WriteLn;
  WriteString("last"); HALT
END Libs.
