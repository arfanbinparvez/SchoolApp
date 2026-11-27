import com.school.api.backup.BackupCipher;
import java.nio.file.*;
public class T {
  public static void main(String[] a) throws Exception {
    Path in = Paths.get("target/cipher-test/in.txt");
    Path enc = Paths.get("target/cipher-test/in.enc");
    Path dec = Paths.get("target/cipher-test/out.txt");
    BackupCipher.encrypt(in, enc, "test-pass-123");
    System.out.println("encrypted=" + BackupCipher.isEncrypted(enc));
    BackupCipher.decrypt(enc, dec, "test-pass-123");
    System.out.println("match=" + Files.readString(dec).equals(Files.readString(in)));
    try { BackupCipher.decrypt(enc, dec, "wrong-pass"); System.out.println("BAD: wrong pass accepted"); }
    catch (Exception e) { System.out.println("wrong-pass rejected: " + e.getClass().getSimpleName()); }
  }
}
