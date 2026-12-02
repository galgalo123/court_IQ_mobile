package com.courtiq.backend.footage;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Keeps uploaded game videos on disk. Full games are far too large for the database. For a hosted
// deployment this is the one place to swap in cloud storage.
@Component
public class FootageStore {

    private final Path root;

    public FootageStore(@Value("${courtiq.uploads-dir:uploads}") String dir) {
        this.root = Path.of(dir, "footage").toAbsolutePath().normalize();
    }

    // Saves the upload under a random name and returns that name.
    public String save(InputStream in, String extension) throws IOException {
        Files.createDirectories(root);
        String name = UUID.randomUUID() + extension;
        Files.copy(in, root.resolve(name), StandardCopyOption.REPLACE_EXISTING);
        return name;
    }

    public Path path(String storedName) {
        Path p = root.resolve(storedName).normalize();
        if (!p.startsWith(root)) throw new IllegalArgumentException("bad file name");
        return p;
    }

    public void delete(String storedName) {
        if (storedName == null) return;
        try {
            Files.deleteIfExists(path(storedName));
        } catch (IOException | IllegalArgumentException ignored) {
            // A missing file is fine: the record is being removed anyway.
        }
    }

    public void deleteAll(Iterable<Footage> footage) {
        for (Footage f : footage) delete(f.getStoredName());
    }
}
