package com.school.api.settings;

import com.school.api.common.BadRequestException;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

@Service
public class NativePickerService {

    private static final String FOLDER_SCRIPT = """
            [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
            Add-Type -AssemblyName System.Windows.Forms
            $d = New-Object System.Windows.Forms.FolderBrowserDialog
            $d.Description = 'Choose backup folder'
            $d.ShowNewFolderButton = $true
            if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
                [Console]::Out.Write($d.SelectedPath)
            }
            """;

    private static final String FILE_SCRIPT = """
            [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
            Add-Type -AssemblyName System.Windows.Forms
            $d = New-Object System.Windows.Forms.OpenFileDialog
            $d.Title = 'Choose backup file'
            $d.Filter = 'Backup files (*.sql;*.dump;*.backup)|*.sql;*.dump;*.backup|All files (*.*)|*.*'
            $d.CheckFileExists = $true
            if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
                [Console]::Out.Write($d.FileName)
            }
            """;

    public String pickDirectory() {
        return showDialog(FOLDER_SCRIPT);
    }

    public String pickFile() {
        return showDialog(FILE_SCRIPT);
    }

    private String showDialog(String script) {
        if (!System.getProperty("os.name", "").toLowerCase().contains("win")) {
            throw new BadRequestException("The native file picker is only available on Windows.");
        }

        try {
            ProcessBuilder builder = new ProcessBuilder(
                    "powershell.exe",
                    "-NoProfile",
                    "-STA",
                    "-WindowStyle", "Hidden",
                    "-Command", script
            );
            builder.redirectErrorStream(true);

            Process process = builder.start();
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();

            if (!process.waitFor(5, TimeUnit.MINUTES)) {
                process.destroyForcibly();
                throw new IllegalStateException("The folder picker did not respond in time.");
            }

            return output.isEmpty() ? null : output;
        } catch (IOException e) {
            throw new IllegalStateException("Could not open the native file picker", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("The native file picker was interrupted", e);
        }
    }
}
