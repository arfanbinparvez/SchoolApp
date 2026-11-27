package com.school.api.settings;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/school-profile")
public class SchoolProfileController {

    private final SchoolProfileService service;
    private final DirectoryBrowserService directoryBrowser;
    private final NativePickerService nativePicker;

    public SchoolProfileController(
            SchoolProfileService service,
            DirectoryBrowserService directoryBrowser,
            NativePickerService nativePicker) {
        this.service = service;
        this.directoryBrowser = directoryBrowser;
        this.nativePicker = nativePicker;
    }

    @GetMapping
    public SchoolProfile get() {
        return service.get();
    }

    @PutMapping
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public SchoolProfile save(@Valid @RequestBody SchoolProfileRequest request) {
        return service.save(request);
    }

    @GetMapping("/browse-directories")
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public DirectoryListing browseDirectories(
            @RequestParam(required = false) String path,
            @RequestParam(defaultValue = "false") boolean includeFiles) {
        return directoryBrowser.list(path, includeFiles);
    }

    @PostMapping("/pick-directory")
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public PickedPath pickDirectory() {
        return new PickedPath(nativePicker.pickDirectory());
    }

    public record PickedPath(String path) {}
}
