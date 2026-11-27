package com.school.api.backup;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;

/**
 * Encrypts backup files with AES-256-GCM. The key is derived from a user
 * passphrase via PBKDF2, so no key material is stored anywhere.
 *
 * File layout: MAGIC(4) | salt(16) | iv(12) | ciphertext+tag
 */
public final class BackupCipher {

    static final byte[] MAGIC = {'S', 'B', 'A', '1'};
    private static final int SALT_LENGTH = 16;
    private static final int IV_LENGTH = 12;
    private static final int KEY_BITS = 256;
    private static final int ITERATIONS = 210_000;
    private static final SecureRandom RANDOM = new SecureRandom();

    private BackupCipher() {}

    public static boolean isEncrypted(Path file) throws IOException {
        byte[] header = new byte[MAGIC.length];
        try (var in = Files.newInputStream(file)) {
            int read = in.readNBytes(header, 0, MAGIC.length);
            return read == MAGIC.length && Arrays.equals(header, MAGIC);
        }
    }

    public static void encrypt(Path input, Path output, String passphrase)
            throws GeneralSecurityException, IOException {
        byte[] salt = new byte[SALT_LENGTH];
        byte[] iv = new byte[IV_LENGTH];
        RANDOM.nextBytes(salt);
        RANDOM.nextBytes(iv);

        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, deriveKey(passphrase, salt), new GCMParameterSpec(128, iv));
        byte[] ciphertext = cipher.doFinal(Files.readAllBytes(input));

        try (var out = Files.newOutputStream(output)) {
            out.write(MAGIC);
            out.write(salt);
            out.write(iv);
            out.write(ciphertext);
        }
    }

    public static void decrypt(Path input, Path output, String passphrase)
            throws GeneralSecurityException, IOException {
        byte[] data = Files.readAllBytes(input);
        if (data.length < MAGIC.length + SALT_LENGTH + IV_LENGTH + 16
                || !Arrays.equals(Arrays.copyOf(data, MAGIC.length), MAGIC)) {
            throw new IllegalArgumentException("File is not an encrypted SchoolApp backup.");
        }

        int offset = MAGIC.length;
        byte[] salt = Arrays.copyOfRange(data, offset, offset + SALT_LENGTH);
        offset += SALT_LENGTH;
        byte[] iv = Arrays.copyOfRange(data, offset, offset + IV_LENGTH);
        offset += IV_LENGTH;
        byte[] ciphertext = Arrays.copyOfRange(data, offset, data.length);

        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, deriveKey(passphrase, salt), new GCMParameterSpec(128, iv));

        try (var out = Files.newOutputStream(output)) {
            out.write(cipher.doFinal(ciphertext));
        }
    }

    private static SecretKey deriveKey(String passphrase, byte[] salt)
            throws GeneralSecurityException {
        PBEKeySpec spec = new PBEKeySpec(
                passphrase.toCharArray(), salt, ITERATIONS, KEY_BITS);
        byte[] derived = SecretKeyFactory
                .getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(spec)
                .getEncoded();
        return new SecretKeySpec(derived, "AES");
    }
}
