package com.aitisiflow.api.service;

import com.aitisiflow.api.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Path;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class StorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void storeAndLoad_validPdf_computesSha256AndStreamsResource() {
        StorageService storage = new StorageService(tempDir.toString());
        UUID appId = UUID.randomUUID();
        MockMultipartFile pdf = new MockMultipartFile(
                "file", "my certificate.pdf", "application/pdf", "hello-pdf".getBytes());

        StorageService.StoredObject stored = storage.store(appId, pdf);
        assertEquals("my_certificate.pdf", stored.sanitizedFileName());
        assertEquals(64, stored.sha256Hex().length());
        assertEquals(9L, stored.sizeBytes());

        Resource res = storage.loadAsResource(stored.storageKey());
        assertTrue(res.exists());
    }

    @Test
    void store_rejectsDisallowedMimeTypeAndEmptyFile() {
        StorageService storage = new StorageService(tempDir.toString());
        UUID appId = UUID.randomUUID();

        MockMultipartFile exe = new MockMultipartFile(
                "file", "malware.exe", "application/x-msdownload", "MZ".getBytes());
        ApiException mimeEx = assertThrows(ApiException.class, () -> storage.store(appId, exe));
        assertEquals(HttpStatus.BAD_REQUEST, mimeEx.getStatus());

        MockMultipartFile empty = new MockMultipartFile("file", "empty.pdf", "application/pdf", new byte[0]);
        ApiException emptyEx = assertThrows(ApiException.class, () -> storage.store(appId, empty));
        assertEquals(HttpStatus.BAD_REQUEST, emptyEx.getStatus());
    }
}
