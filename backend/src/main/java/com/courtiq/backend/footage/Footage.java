package com.courtiq.backend.footage;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

// Game film attached to a fixture for film study: a link (YouTube, Google Drive, Hudl...) or an uploaded
// video file kept on the server's disk.
@Entity
@Table(name = "game_footage")
public class Footage {

    public enum Kind { LINK, VIDEO }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "fixture_id", nullable = false)
    private Long fixtureId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Kind kind;

    @Column(nullable = false, length = 80)
    private String title;

    // For a link: the address. For a video: null.
    @Column(length = 1000)
    private String url;

    // For a video: the stored file's name inside the uploads folder, its type and size.
    @Column(name = "stored_name", length = 200)
    private String storedName;

    @Column(name = "content_type", length = 60)
    private String contentType;

    @Column(name = "size_bytes")
    private Long sizeBytes;

    @Column(name = "added_by", nullable = false)
    private Long addedBy;

    @Column(name = "added_at", nullable = false)
    private Instant addedAt;

    public Footage() {
    }

    public static Footage link(Long fixtureId, String title, String url, Long by) {
        Footage f = new Footage(fixtureId, Kind.LINK, title, by);
        f.url = url;
        return f;
    }

    public static Footage video(Long fixtureId, String title, String storedName, String contentType, long size, Long by) {
        Footage f = new Footage(fixtureId, Kind.VIDEO, title, by);
        f.storedName = storedName;
        f.contentType = contentType;
        f.sizeBytes = size;
        return f;
    }

    private Footage(Long fixtureId, Kind kind, String title, Long by) {
        this.fixtureId = fixtureId;
        this.kind = kind;
        this.title = title;
        this.addedBy = by;
        this.addedAt = Instant.now();
    }

    public Long getId() { return id; }

    public Long getFixtureId() { return fixtureId; }

    public Kind getKind() { return kind; }

    public String getTitle() { return title; }

    public String getUrl() { return url; }

    public String getStoredName() { return storedName; }

    public String getContentType() { return contentType; }

    public Long getSizeBytes() { return sizeBytes; }

    public Long getAddedBy() { return addedBy; }

    public Instant getAddedAt() { return addedAt; }
}
