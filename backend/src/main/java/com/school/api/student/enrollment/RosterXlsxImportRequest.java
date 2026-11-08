package com.school.api.student.enrollment;

import com.school.api.common.BadRequestException;

import java.util.Base64;

/**
 * The browser cannot post a binary body through the JSON API helper, so the
 * workbook travels as base64 alongside its original file name.
 */
public record RosterXlsxImportRequest(
        String fileName,
        String contentBase64
) {

    public byte[] decode() {

        if (contentBase64 == null || contentBase64.isBlank()) {
            throw new BadRequestException("Attach an Excel workbook to import");
        }

        String payload = contentBase64.contains(",")
                ? contentBase64.substring(contentBase64.indexOf(',') + 1)
                : contentBase64;

        try {
            return Base64.getMimeDecoder().decode(payload);
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("The workbook content could not be decoded");
        }
    }
}
