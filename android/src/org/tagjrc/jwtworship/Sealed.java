package org.tagjrc.jwtworship;

import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.security.AlgorithmParameters;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Opens a message of the sender (RFC 8291, aes128gcm). Only this phone has the key, so Google cannot read the words. */
final class Sealed {
  static KeyPair keys() throws Exception { KeyPairGenerator g = KeyPairGenerator.getInstance("EC"); g.initialize(new ECGenParameterSpec("secp256r1")); return g.generateKeyPair(); }

  /** The public key as 65 bytes: 4, x, y. */
  static byte[] point(ECPublicKey k) {
    byte[] o = new byte[65]; o[0] = 4;
    put(k.getW().getAffineX(), o, 1); put(k.getW().getAffineY(), o, 33);
    return o;
  }
  static void put(BigInteger n, byte[] o, int at) { byte[] b = n.toByteArray(); int from = Math.max(0, b.length - 32), len = b.length - from; System.arraycopy(b, from, o, at + 32 - len, len); }

  static byte[] mac(byte[] key, byte[]... parts) throws Exception { Mac m = Mac.getInstance("HmacSHA256"); m.init(new SecretKeySpec(key, "HmacSHA256")); for (byte[] p : parts) m.update(p); return m.doFinal(); }
  static byte[] text(String s) throws Exception { return s.getBytes("UTF-8"); }

  static byte[] open(byte[] in, byte[] priv, byte[] pub, byte[] auth) throws Exception {
    if (in.length < 21 + 65 + 17 || (in[20] & 255) != 65) throw new Exception("not a message");
    byte[] salt = Arrays.copyOf(in, 16), them = Arrays.copyOfRange(in, 21, 86), one = {1};
    if (them[0] != 4) throw new Exception("not a key");
    KeyFactory f = KeyFactory.getInstance("EC");
    AlgorithmParameters a = AlgorithmParameters.getInstance("EC"); a.init(new ECGenParameterSpec("secp256r1"));
    ECParameterSpec curve = a.getParameterSpec(ECParameterSpec.class);
    PrivateKey mine = f.generatePrivate(new PKCS8EncodedKeySpec(priv));
    KeyAgreement k = KeyAgreement.getInstance("ECDH"); k.init(mine);
    k.doPhase(f.generatePublic(new ECPublicKeySpec(new ECPoint(new BigInteger(1, Arrays.copyOfRange(them, 1, 33)), new BigInteger(1, Arrays.copyOfRange(them, 33, 65))), curve)), true);
    byte[] ikm = mac(mac(auth, k.generateSecret()), text("WebPush: info\0"), pub, them, one), prk = mac(salt, ikm);
    byte[] cek = Arrays.copyOf(mac(prk, text("Content-Encoding: aes128gcm\0"), one), 16), nonce = Arrays.copyOf(mac(prk, text("Content-Encoding: nonce\0"), one), 12);
    Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
    byte[] o = c.doFinal(in, 86, in.length - 86);
    int n = o.length - 1; while (n >= 0 && o[n] == 0) n--; /* padding */
    if (n < 0 || o[n] != 2) throw new Exception("not the whole message");
    return Arrays.copyOf(o, n);
  }
}
