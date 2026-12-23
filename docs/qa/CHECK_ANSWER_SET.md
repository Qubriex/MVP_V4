# Lesson Check: 40 answers per Check question (QBX-032, QBX-046)

Grader: `rules_v4` (rule grader, no AI). 58 Checks, 116 questions × 40 machine-written answers = 4640. Each answer is graded on the rubric of the question it answers (QBX-046).
Made by `node backend/scripts/check-answer-set.js` on 2026-12-23.

| | Result |
|---|---|
| Correct paraphrases passed | **2097 / 2320** (90%) |
| Keyword-rich wrong answers failed | **1599 / 2320** (69%) |

What the wrong answers are: the right symbols with no meaning (5), meanings swapped between ideas (5), negated meanings such as "// does not give the whole number" (5), the question copied, "I do not know", off-topic text (5).
Machine-written answers are a floor. The AI rubric run (`backend/scripts/mentor-acceptance.js` and the Check rubric) starts once Gemini billing is approved.

## Per Check

| Lesson | Correct passed | Wrong failed | A wrong answer that passed |
|---|---|---|---|
| py-m1-l1 | 40 / 40 | 19 / 40 | “print gives the line. line gives the print” (+20) |
| py-m1-l2 | 40 / 40 | 26 / 40 | “int gives the float. float gives the str. str gives the bool. bool giv” (+13) |
| py-m1-l3 | 40 / 40 | 35 / 40 | “== gives the assigns. assigns gives the compare” (+4) |
| py-m1-l4 | 40 / 40 | 20 / 40 | “input gives the text. text gives the int(. int( gives the input” (+19) |
| py-m2-l1 | 40 / 40 | 30 / 40 | “if gives the elif. elif gives the else. else gives the true. true give” (+9) |
| py-m2-l2 | 40 / 40 | 24 / 40 | “for gives the every. each gives the list. range gives the for” (+15) |
| py-m2-l3 | 40 / 40 | 19 / 40 | “while gives the condition. condition gives the stop. stop gives the wh” (+20) |
| py-m2-l4 | 40 / 40 | 30 / 40 | “break gives the continue. continue gives the break” (+9) |
| py-m3-l1 | 40 / 40 | 25 / 40 | “def gives the once. once gives the call. call gives the def” (+14) |
| py-m3-l2 | 40 / 40 | 20 / 40 | “parameter gives the argument. argument gives the value. value gives th” (+19) |
| py-m3-l3 | 40 / 40 | 23 / 40 | “return gives the result. value gives the show. print gives the return” (+16) |
| py-m3-l4 | 40 / 40 | 21 / 40 | “the answer uses base case itself” (+18) |
| py-m4-l1 | 37 / 40 | 35 / 40 | “[0] gives the last is. 4 gives the index” (+4) |
| py-m4-l2 | 40 / 40 | 19 / 40 | “tuple gives the change. change gives the tuple” (+20) |
| py-m4-l3 | 40 / 40 | 27 / 40 | “set gives the duplicate. duplicate gives the common. in gives the set” (+12) |
| py-m4-l4 | 34 / 40 | 21 / 40 | “key does not give the key and value does not give the value and [ does” (+18) |
| py-m4-l5 | 40 / 40 | 30 / 40 | “strip gives the title. title gives the strip” (+9) |
| py-m5-l1 | 30 / 40 | 37 / 40 | “"a" gives the automatically. automatically gives the append” (+2) |
| py-m5-l2 | 40 / 40 | 28 / 40 | “try gives the except. except gives the valueerror. valueerror gives th” (+11) |
| py-m6-l1 | 40 / 40 | 23 / 40 | “class gives the object. object gives the class” (+16) |
| py-m6-l2 | 40 / 40 | 21 / 40 | “inherit gives the super. super gives the override. override gives the ” (+18) |
| py-m6-l3 | 40 / 40 | 30 / 40 | “polymorphism gives the pay. pay gives the polymorphism” (+9) |
| py-m6-l4 | 20 / 40 | 31 / 40 | “encapsulation gives the method. method gives the encapsulation” (+8) |
| py-m7-l1 | 40 / 40 | 26 / 40 | “import gives the random. random gives the shuffle. shuffle gives the i” (+13) |
| py-m7-l2 | 40 / 40 | 20 / 40 | “counter gives the requirements. requirements gives the counter” (+19) |
| py-m7-l3 | 37 / 40 | 24 / 40 | “pandas gives the table. mean gives the dataframe. column gives the ave” (+15) |
| py-m8-l1 | 35 / 40 | 32 / 40 | “step does not give the step and function does not give the function an” (+7) |
| py-m8-l2 | 20 / 40 | 35 / 40 | “nothing gives the assertionerror. assertionerror gives the nothing” (+4) |
| jv-m1-l1 | 40 / 40 | 24 / 40 | “class gives the main. main gives the println. println gives the class” (+15) |
| jv-m1-l2 | 33 / 40 | 38 / 40 | “int gives the decimal. double gives the int” (+1) |
| jv-m1-l3 | 34 / 40 | 35 / 40 | “&& gives the both. both gives the &&” (+4) |
| jv-m1-l4 | 33 / 40 | 34 / 40 | “scanner gives the leftover. nextint gives the import. printf gives the” (+5) |
| jv-m2-l1 | 40 / 40 | 30 / 40 | “if gives the condition. >= gives the else” (+9) |
| jv-m2-l2 | 40 / 40 | 29 / 40 | “for gives the start. i++ gives the for” (+10) |
| jv-m2-l3 | 40 / 40 | 25 / 40 | “while gives the stop. stop gives the while” (+14) |
| jv-m3-l1 | 40 / 40 | 19 / 40 | “method gives the repeat. repeat gives the method” (+20) |
| jv-m3-l2 | 40 / 40 | 26 / 40 | “method gives the parameter. parameter gives the call. call gives the m” (+13) |
| jv-m3-l3 | 40 / 40 | 19 / 40 | “return gives the reuse. reuse gives the return” (+20) |
| jv-m3-l4 | 40 / 40 | 24 / 40 | “overload number of overload number of” (+15) |
| jv-m4-l1 | 37 / 40 | 29 / 40 | “array does not give the array and 0 does not give the index and loop d” (+10) |
| jv-m4-l2 | 40 / 40 | 28 / 40 | “2d gives the total. loop gives the row” (+11) |
| jv-m4-l3 | 22 / 40 | 36 / 40 | “trim gives the contains. indexof gives the tolowercase” (+3) |
| jv-m5-l1 | 40 / 40 | 27 / 40 | “class gives the object. object gives the field. field gives the class” (+12) |
| jv-m5-l2 | 27 / 40 | 37 / 40 | “this gives the same name. field gives the parameter” (+2) |
| jv-m5-l3 | 13 / 40 | 37 / 40 | “extends gives the @override. override gives the inherit” (+2) |
| jv-m5-l4 | 40 / 40 | 21 / 40 | “polymorphism gives the parent. parent gives the runtime. runtime gives” (+18) |
| jv-m5-l5 | 40 / 40 | 23 / 40 | “interface gives the polymorphism. polymorphism gives the interface” (+16) |
| jv-m5-l6 | 30 / 40 | 32 / 40 | “private gives the getter. this gives the hidden” (+7) |
| jv-m6-l1 | 40 / 40 | 27 / 40 | “try gives the specific. exception gives the catch. throw gives the num” (+12) |
| jv-m6-l2 | 40 / 40 | 24 / 40 | “files gives the readalllines. readalllines gives the ioexception. ioex” (+15) |
| jv-m7-l1 | 32 / 40 | 30 / 40 | “arraylist gives the grow. grow gives the arraylist” (+9) |
| jv-m7-l2 | 7 / 40 | 40 / 40 | — |
| jv-m7-l3 | 32 / 40 | 33 / 40 | “hashset gives the once. duplicate gives the fast. contains gives the h” (+6) |
| jv-m7-l4 | 40 / 40 | 28 / 40 | “<t> gives the without copying. without copying gives the generic” (+11) |
| jv-m8-l1 | 40 / 40 | 33 / 40 | “-> gives the removeif. removeif gives the lambda” (+6) |
| jv-m8-l2 | 40 / 40 | 24 / 40 | “stream gives the filter. filter gives the sum. sum gives the stream” (+15) |
| jv-m9-l1 | 24 / 40 | 31 / 40 | “the answer uses one job easy to change” (+8) |
| jv-m9-l2 | 40 / 40 | 25 / 40 | “test gives the boundary. boundary gives the test” (+14) |
