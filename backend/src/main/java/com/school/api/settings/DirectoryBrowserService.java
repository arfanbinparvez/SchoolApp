package com.school.api.settings;

import com.school.api.common.BadRequestException;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

@Service
public class DirectoryBrowserService {

    public DirectoryListing list(String path, boolean includeFiles) {
        if (path == null || path.isBlank()) {
            return listRoots();
        }

        Path dir;
        try {
            dir = Paths.get(path.trim()).toAbsolutePath().normalize();
        } catch (RuntimeException e) {
            throw new BadRequestException("Invalid folder path: " + path);
        }

        if (!Files.isDirectory(dir)) {
            throw new BadRequestException("Folder does not exist or is not a directory: " + dir);
        }

        Path parent = dir.getParent();
        List<DirectoryListing.DirectoryEntry> directories;
        List<DirectoryListing.DirectoryEntry> files = List.of();
        try (var stream = Files.list(dir)) {
            List<Path> children = stream.toList();
            directories = children.stream()
                    .filter(Files::isDirectory)
                    .sorted(Comparator.comparing(p -> p.getFileName().toString(), String.CASE_INSENSITIVE_ORDER))
                    .map(p -> new DirectoryListing.DirectoryEntry(
                            p.getFileName().toString(),
                            p.toString()))
                    .toList();
            if (includeFiles) {
                files = children.stream()
                        .filter(Files::isRegularFile)
                        .sorted(Comparator.comparing(p -> p.getFileName().toString(), String.CASE_INSENSITIVE_ORDER))
                        .map(p -> new DirectoryListing.DirectoryEntry(
                                p.getFileName().toString(),
                                p.toString()))
                        .toList();
            }
        } catch (IOException e) {
            throw new BadRequestException("Cannot read folder: " + dir);
        }

        return new DirectoryListing(dir.toString(), parent == null ? null : parent.toString(), directories, files);
    }

    private DirectoryListing listRoots() {
        File[] roots = File.listRoots();
        List<DirectoryListing.DirectoryEntry> entries = roots == null
                ? List.of()
                : Arrays.stream(roots)
                        .map(root -> new DirectoryListing.DirectoryEntry(
                                root.getPath(),
                                root.getPath()))
                        .toList();
        return new DirectoryListing("", null, entries, List.of());
    }
}
