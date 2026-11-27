package com.school.api.settings;

import java.util.List;

public record DirectoryListing(
        String current,
        String parent,
        List<DirectoryEntry> directories,
        List<DirectoryEntry> files
) {
    public record DirectoryEntry(String name, String path) {}
}
