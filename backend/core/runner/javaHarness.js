// core/runner/javaHarness.js — QBX-024 / QBX-041: Java method tasks are graded
// by CALLING the learner's code from a hidden grader class, not by reading
// what their main prints. The learner's main is never run for these tests;
// it is only for their own experiments.
//
// A call test is { call: 'isLeap(1900)', expected: 'false' } (an expression;
// a bare method name means a static method of the learner's public class), or
// { run: 'Book b = new Book(); b.pages = 301; return b.isLong();' } (a block
// that returns the value), optionally with prints: true to compare what the
// code printed instead of what it returned.
//
// How the grader keeps the result honest:
//   - It reads a one-time nonce from stdin, then swaps System.out/System.in
//     before any learner code runs. What the learner prints goes to a buffer;
//     only the grader can write result lines (tagged with the nonce) to the
//     real stdout.
//   - The JVM policy grants "setIO" to the grader's code base only. The
//     learner's classes get nothing but their scratch folder, so they cannot
//     swap the streams back, read the grader's fields (no reflection access)
//     or open the real stdout file descriptor.
//   - Each test runs in its own thread with a time limit, so one endless loop
//     fails one test, not the whole run.

export const HARNESS_CLASS = 'QbxGrader';

const PRIMS = 'byte short int long float double char boolean';

/** The Java statement block for one test. */
function body(t, cls) {
  if (t.run != null) return String(t.run);
  // A bare call such as isLeap(1900) or max(a, b) is a static method of the
  // learner's class. Anything else (new Book(...).isLong(), Main.x(...)) is
  // used as written.
  const expr = String(t.call).trim();
  const bare = /^[a-z_$][\w$]*\s*\(/.test(expr) && !/^(new|this|super)\b/.test(expr);
  const full = bare ? `${cls}.${expr}` : expr;
  return t.prints ? `${full};\n return null;` : `return ${full};`;
}

/**
 * The grader's Java source. Each test becomes a private static method
 * returning Object (boxing happens automatically).
 */
export function harnessSource(tests, cls = 'Main') {
  const methods = tests.map((t, i) => `  private static Object t${i}() throws Throwable {\n ${body(t, cls)}\n  }`).join('\n');
  const cases = tests.map((t, i) => `      case ${i}: return t${i}();`).join('\n');
  const prints = tests.map(t => (t.prints ? 'true' : 'false')).join(', ');
  return `import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public final class ${HARNESS_CLASS} {
  private static final boolean[] PRINTS = { ${prints} };
${methods}
  private static Object call(int i) throws Throwable {
    switch (i) {
${cases}
      default: return null;
    }
  }
  private static String fmt(Object o) {
    if (o == null) return "null";
    if (o instanceof int[]) return Arrays.toString((int[]) o);
    if (o instanceof long[]) return Arrays.toString((long[]) o);
    if (o instanceof double[]) return Arrays.toString((double[]) o);
    if (o instanceof float[]) return Arrays.toString((float[]) o);
    if (o instanceof char[]) return Arrays.toString((char[]) o);
    if (o instanceof boolean[]) return Arrays.toString((boolean[]) o);
    if (o instanceof byte[]) return Arrays.toString((byte[]) o);
    if (o instanceof short[]) return Arrays.toString((short[]) o);
    if (o instanceof Object[]) return Arrays.deepToString((Object[]) o);
    return String.valueOf(o);
  }
  private static String kind(Object o) {
    if (o instanceof String) return "S";
    if (o instanceof Character) return "C";
    return "V";
  }
  private static String b64(String s) {
    return Base64.getEncoder().encodeToString(s.getBytes(StandardCharsets.UTF_8));
  }
  public static void main(String[] args) throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    final String nonce = String.valueOf(in.readLine()).trim();
    final long limit = Long.parseLong(String.valueOf(in.readLine()).trim());
    final PrintStream real = System.out;
    System.setIn(new ByteArrayInputStream(new byte[0]));
    for (int i = 0; i < PRINTS.length; i++) {
      final int n = i;
      final ByteArrayOutputStream buf = new ByteArrayOutputStream();
      final PrintStream cap = new PrintStream(buf, true, "UTF-8");
      System.setOut(cap);
      System.setErr(cap);
      final Object[] box = new Object[1];
      final Throwable[] err = new Throwable[1];
      final boolean[] done = new boolean[1];
      Thread th = new Thread(() -> {
        try { box[0] = call(n); } catch (Throwable e) { err[0] = e; }
        done[0] = true;
      });
      th.setDaemon(true);
      th.start();
      th.join(limit);
      cap.flush();
      String status; String value; String k = "V";
      if (!done[0]) { status = "TIMEOUT"; value = ""; }
      else if (err[0] != null) {
        Throwable e = err[0];
        if (e instanceof ExceptionInInitializerError && e.getCause() != null) e = e.getCause();
        status = "EXC"; value = e.getClass().getSimpleName() + (e.getMessage() != null ? ": " + e.getMessage() : "");
      } else if (PRINTS[n]) { status = "OK"; value = new String(buf.toByteArray(), StandardCharsets.UTF_8); }
      else { status = "OK"; value = fmt(box[0]); k = kind(box[0]); }
      if (value.length() > 4000) value = value.substring(0, 4000);
      real.println("@@QBX:" + nonce + ":" + n + ":" + status + ":" + k + ":" + b64(value));
      real.flush();
    }
    real.flush();
    Runtime.getRuntime().halt(0);
  }
}
`;
}

/** Parse the grader's result lines. Only lines carrying the nonce count. */
export function parseHarness(out, nonce, count) {
  const found = new Array(count).fill(null);
  const re = new RegExp(`^@@QBX:${nonce}:(\\d+):(OK|EXC|TIMEOUT):([SCV]):([A-Za-z0-9+/=]*)$`);
  for (const line of String(out || '').split('\n')) {
    const m = re.exec(line.trim());
    if (!m) continue;
    const i = Number(m[1]);
    if (i >= 0 && i < count && found[i] == null) found[i] = { status: m[2], kind: m[3], value: Buffer.from(m[4], 'base64').toString('utf8') };
  }
  return found;
}

const NUM = /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/;
/** Numbers compare by value (2.0 = 2, tiny float noise ignored); text exactly (trailing spaces per line ignored). */
export function sameValue(got, expected) {
  const g = String(got ?? '').replace(/\r/g, '');
  const e = String(expected ?? '').replace(/\r/g, '');
  if (NUM.test(g.trim()) && NUM.test(e.trim())) {
    const a = Number(g); const b = Number(e);
    return a === b || Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
  }
  const tidy = (s) => s.split('\n').map(l => l.trimEnd()).join('\n').replace(/\n+$/, '');
  return tidy(g) === tidy(e);
}

export const isCallTest = (t) => t && (t.call != null || t.run != null);
export const isRunTest = (t) => t && (t.output != null || t.lines != null);
export const isHintTest = (t) => t && (t.pattern != null || t.absent != null);
export { PRIMS };
