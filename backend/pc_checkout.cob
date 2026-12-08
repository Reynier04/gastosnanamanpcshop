IDENTIFICATION DIVISION.
       PROGRAM-ID. PC-CHECKOUT.

       ENVIRONMENT DIVISION.
       INPUT-OUTPUT SECTION.
       FILE-CONTROL.
           SELECT IN-FILE ASSIGN TO "backend/order_input.txt"
               ORGANIZATION IS LINE SEQUENTIAL.
           SELECT OUT-FILE ASSIGN TO "backend/order_output.txt"
               ORGANIZATION IS LINE SEQUENTIAL.

       DATA DIVISION.
       FILE SECTION.
       FD IN-FILE.
       01 IN-RECORD.
          05 IN-ID             PIC 9(02).
          05 FILLER            PIC X(01).
          05 IN-PRICE          PIC 9(06)V99.
          05 FILLER            PIC X(01).
          05 IN-STOCK          PIC 9(03).
          05 FILLER            PIC X(01).
          05 IN-QTY            PIC 9(03).

       FD OUT-FILE.
       01 OUT-RECORD           PIC X(120).

       WORKING-STORAGE SECTION.
       01 EOF-FLAG             PIC X(01) VALUE "N".
       01 HAS-ERROR            PIC X(01) VALUE "N".
       01 ITEM-TOTAL           PIC 9(08)V99 VALUE 0.
       01 SUBTOTAL             PIC 9(08)V99 VALUE 0.
       01 DISCOUNT-AMT         PIC 9(08)V99 VALUE 0.
       01 AFTER-DISC           PIC 9(08)V99 VALUE 0.
       01 VAT-AMT              PIC 9(08)V99 VALUE 0.
       01 GRAND-TOTAL          PIC 9(08)V99 VALUE 0.
       01 NEW-STOCK            PIC 9(03) VALUE 0.

       01 DISP-SUB             PIC ZZZ,ZZ9.99.
       01 DISP-DISC            PIC ZZZ,ZZ9.99.
       01 DISP-VAT             PIC ZZZ,ZZ9.99.
       01 DISP-TOTAL           PIC ZZZ,ZZ9.99.

       PROCEDURE DIVISION.
       MAIN-PART.
           OPEN INPUT IN-FILE
           OPEN OUTPUT OUT-FILE

           PERFORM UNTIL EOF-FLAG = "Y" OR HAS-ERROR = "Y"
               READ IN-FILE
                   AT END
                       MOVE "Y" TO EOF-FLAG
                   NOT AT END
                       PERFORM CHECK-ITEM
               END-READ
           END-PERFORM

           IF HAS-ERROR = "N"
               PERFORM COMPUTE-BILL
           END-IF

           CLOSE IN-FILE
           CLOSE OUT-FILE
           STOP RUN.

       CHECK-ITEM.
           IF IN-QTY <= 0
               MOVE "ERROR|Invalid quantity." TO OUT-RECORD
               WRITE OUT-RECORD
               MOVE "Y" TO HAS-ERROR
           ELSE
               IF IN-QTY > IN-STOCK
                   MOVE "ERROR|Kulang ang stock para sa quantity mo."
                       TO OUT-RECORD
                   WRITE OUT-RECORD
                   MOVE "Y" TO HAS-ERROR
               ELSE
                   COMPUTE ITEM-TOTAL = IN-PRICE * IN-QTY
                   ADD ITEM-TOTAL TO SUBTOTAL
                   COMPUTE NEW-STOCK = IN-STOCK - IN-QTY

                   STRING "ITEM|" IN-ID "|" NEW-STOCK
                       DELIMITED BY SIZE INTO OUT-RECORD
                   END-STRING
                   WRITE OUT-RECORD
               END-IF
           END-IF.

       COMPUTE-BILL.
           IF SUBTOTAL >= 25000.00
               COMPUTE DISCOUNT-AMT = SUBTOTAL * 0.08
           ELSE
               MOVE 0 TO DISCOUNT-AMT
           END-IF

           COMPUTE AFTER-DISC = SUBTOTAL - DISCOUNT-AMT
           COMPUTE VAT-AMT = AFTER-DISC * 0.12
           COMPUTE GRAND-TOTAL = AFTER-DISC + VAT-AMT

           MOVE SUBTOTAL TO DISP-SUB
           MOVE DISCOUNT-AMT TO DISP-DISC
           MOVE VAT-AMT TO DISP-VAT
           MOVE GRAND-TOTAL TO DISP-TOTAL

           STRING "SUMMARY|" DISP-SUB "|" DISP-DISC "|"
               DISP-VAT "|" DISP-TOTAL
               DELIMITED BY SIZE INTO OUT-RECORD
           END-STRING
           WRITE OUT-RECORD.