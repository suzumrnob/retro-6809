// BASIC09 のサンプル
const SAMPLES_B09=[
{name:'はじめの一歩（平均を求める）',file:'average',src:`PROCEDURE average
REM 数を入れると合計と平均を出す。0 で終わり
DIM count:INTEGER; n,total:REAL
count:=0 \\ total:=0
LOOP
  INPUT "number (0 to end)? ",n
EXITIF n=0 THEN
ENDEXIT
  count:=count+1
  total:=total+n
ENDLOOP
IF count>0 THEN
  PRINT count; " numbers, total "; total; ", average "; total/count
ENDIF
END
`},
{name:'書式をそろえた表',file:'table',src:`PROCEDURE table
DIM i:INTEGER; r:REAL
PRINT "  N   SQUARE     ROOT      SIN       CIRCLE AREA"
FOR i:=1 TO 12
  r:=i
  PRINT USING "I3>,X2,I6>,X2,R9.4>,X2,R8.4>,X2,R12.3>",i,i*i,SQRT(r),SIN(r),PI*r*r
NEXT i
PRINT
PRINT "PI ="; PI, "2^20 ="; 2^20
END
`},
{name:'ハノイの塔（手続きが自分を呼ぶ）',file:'hanoi',src:`PROCEDURE hanoi
DIM n,moves:INTEGER
n:=4 \\ moves:=0
RUN move(n,"left","right","center",moves)
PRINT moves; " moves"
END

PROCEDURE move
PARAM n:INTEGER; from,dest,other:STRING[8]
PARAM moves:INTEGER
IF n>0 THEN
  RUN move(n-1,from,other,dest,moves)
  moves:=moves+1
  PRINT "disc "; n; ": "; from; " -> "; dest
  RUN move(n-1,other,dest,from,moves)
ENDIF
END
`},
{name:'レコードと配列（成績表）',file:'grades',src:`PROCEDURE grades
REM TYPE で自分の型を作る
TYPE student=name:STRING[10]; score(3):INTEGER; total:INTEGER
DIM s(5),work:student
DIM i,j,n:INTEGER
n:=5
FOR i:=1 TO n
  READ s(i).name
  s(i).total:=0
  FOR j:=1 TO 3
    READ s(i).score(j)
    s(i).total:=s(i).total+s(i).score(j)
  NEXT j
NEXT i
REM 合計の大きい順に並べる
FOR i:=1 TO n-1
  FOR j:=i+1 TO n
    IF s(j).total>s(i).total THEN
      work:=s(i)
      s(i):=s(j)
      s(j):=work
    ENDIF
  NEXT j
NEXT i
PRINT "NAME        ENG MATH  SCI  TOTAL"
FOR i:=1 TO n
  PRINT USING "S10,3(I5>),I7>",s(i).name,s(i).score(1),s(i).score(2),s(i).score(3),s(i).total
NEXT i
END
DATA "Akira",72,88,65
DATA "Emi",91,78,84
DATA "Ken",55,62,70
DATA "Noriko",85,95,90
DATA "Taro",68,71,77
`},
{name:'ファイル（電話帳を探す）',file:'phones',src:`PROCEDURE phones
TYPE entry=name:STRING[12]; tel:STRING[14]
DIM e:entry; path,i:INTEGER; key:STRING[12]
ON ERROR GOTO 100
DELETE "phones.dat"
10 ON ERROR
CREATE #path,"phones.dat":WRITE
FOR i:=1 TO 4
  READ e.name,e.tel
  PUT #path,e
NEXT i
CLOSE #path

OPEN #path,"phones.dat":UPDATE
PRINT "3rd entry: ";
SEEK #path,SIZE(e)*2
GET #path,e
PRINT e.name, e.tel
INPUT "name to find? ",key
SEEK #path,0
WHILE NOT(EOF(#path)) DO
  GET #path,e
  IF SUBSTR(key,e.name)>0 THEN
    PRINT e.name, e.tel
  ENDIF
ENDWHILE
CLOSE #path
END
100 REM ファイルがまだないときはここへ来る
IF ERR=216 THEN 10
STOP "disk error"
DATA "ichiro","0762-11-1111","jiro","0762-22-2222"
DATA "saburo","0762-33-3333","shiro","0762-44-4444"
`},
{name:'グラフィックス（リサジュー）',file:'lissa',src:`PROCEDURE lissa
REM ESC G は画面装置の絵の命令 (640x200、8 色)
DIM x,y,px,py,i,c:INTEGER; t:REAL; e:STRING[2]
e:=CHR$(27)+"G"
PRINT CHR$(26); e; "E;";
FOR c:=1 TO 3
  FOR i:=0 TO 120
    t:=i*PI/60
    x:=320+FIX(280*SIN(t*c))
    y:=100+FIX(90*COS(t*(c+1)))
    IF i>0 THEN
      PRINT e; "L"; px; ","; py; ","; x; ","; y; ","; c*2; ";";
    ENDIF
    px:=x \\ py:=y
  NEXT i
NEXT c
PRINT
END
`},
{name:'数当てゲーム',file:'guess',src:`PROCEDURE guess
DIM answer,try,count:INTEGER
answer:=FIX(RND(-VAL(RIGHT$(DATE$,2))))
answer:=INT(RND(100))+1
count:=0
PRINT "I am thinking of a number from 1 to 100."
REPEAT
  INPUT "your guess? ",try
  count:=count+1
  IF try<answer THEN PRINT "too small"
  ENDIF
  IF try>answer THEN PRINT "too big"
  ENDIF
UNTIL try=answer
PRINT "Right! It took "; count; " guesses."
END
`},
{name:'動的リンク（別のモジュールを RUN）',file:'menu',pack:['addup','timesup'],src:`PROCEDURE menu
REM addup と timesup は別々のモジュールになって /h0/CMDS に入る。
REM menu は、文字列で名前を決めて、実行中に読み込んで呼ぶ
DIM name(2):STRING[10]; i:INTEGER; r:REAL
name(1):="addup" \\ name(2):="timesup"
FOR i:=1 TO 2
  RUN name(i)(10,r)
  PRINT name(i); ": "; r
  KILL name(i)
NEXT i
END

PROCEDURE addup
PARAM n:INTEGER; result:REAL
DIM i:INTEGER
result:=0
FOR i:=1 TO n \\ result:=result+i \\ NEXT i
END

PROCEDURE timesup
PARAM n:INTEGER; result:REAL
DIM i:INTEGER
result:=1
FOR i:=1 TO n \\ result:=result*i \\ NEXT i
END
`}];
