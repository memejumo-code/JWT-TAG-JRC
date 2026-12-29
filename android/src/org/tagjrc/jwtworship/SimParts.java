package org.tagjrc.jwtworship;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Cuts a message into hidden SMS and puts it together again. Each SMS begins with six signs: J1, two that name the message,
 * the number of this piece and how many there are.
 */
final class SimParts {
  static final int ROOM = 114, MOST = 4;
  final String name; final int at, of; final byte[] body;
  private SimParts(String name, int at, int of, byte[] body) { this.name = name; this.at = at; this.of = of; this.body = body; }

  /** The pieces, or nothing when the message is empty or too long. */
  static List<byte[]> cut(String text, String name) {
    byte[] b = text == null ? new byte[0] : text.getBytes(StandardCharsets.UTF_8); List<byte[]> out = new ArrayList<byte[]>();
    int of = (b.length + ROOM - 1) / ROOM; if (of < 1 || of > MOST || name == null || !name.matches("[0-9a-z]{2}")) return out;
    for (int i = 0; i < of; i++) { int from = i * ROOM, n = Math.min(ROOM, b.length - from); byte[] h = ("J1" + name + (i + 1) + of).getBytes(StandardCharsets.US_ASCII), p = new byte[h.length + n]; System.arraycopy(h, 0, p, 0, h.length); System.arraycopy(b, from, p, h.length, n); out.add(p); }
    return out;
  }
  /** One piece as it came, or null when it is not from JWT. */
  static SimParts read(byte[] p) {
    if (p == null || p.length < 7 || p.length > 6 + ROOM || p[0] != 'J' || p[1] != '1') return null;
    String n = new String(p, 2, 2, StandardCharsets.US_ASCII); int at = p[4] - '0', of = p[5] - '0'; if (!n.matches("[0-9a-z]{2}") || of < 1 || of > MOST || at < 1 || at > of) return null;
    byte[] b = new byte[p.length - 6]; System.arraycopy(p, 6, b, 0, b.length); return new SimParts(n, at, of, b);
  }
  static String join(byte[][] all) { ByteArrayOutputStream o = new ByteArrayOutputStream(); for (byte[] b : all) o.write(b, 0, b.length); return new String(o.toByteArray(), StandardCharsets.UTF_8); }
  /** The last nine figures, so that 0712, 255712 and +255712 are the same phone. */
  static String tail(String n) { String d = n == null ? "" : n.replaceAll("[^0-9]", ""); return d.length() > 9 ? d.substring(d.length() - 9) : d; }
}
