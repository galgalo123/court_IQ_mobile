package com.courtiq.backend.photo;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

// A profile photo or team logo. One per owner: a user's account, a roster player (for players the manager
// adds before they join), or a team.
@Entity
@Table(name = "photos", uniqueConstraints = @UniqueConstraint(columnNames = {"owner_type", "owner_id"}))
public class Photo {

    public enum Owner { USER, ROSTER, TEAM }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "owner_type", nullable = false, length = 10)
    private Owner ownerType;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    // The team the photo belongs to, so the app can load every photo for a team in one request.
    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(name = "content_type", nullable = false, length = 20)
    private String contentType;

    @JdbcTypeCode(SqlTypes.VARBINARY)
    @Column(nullable = false)
    private byte[] data;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "updated_by")
    private Long updatedBy;

    public Photo() {
    }

    public Photo(Owner ownerType, Long ownerId, Long teamId) {
        this.ownerType = ownerType;
        this.ownerId = ownerId;
        this.teamId = teamId;
    }

    public void replace(String contentType, byte[] data, Long by) {
        this.contentType = contentType;
        this.data = data;
        this.updatedBy = by;
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }

    public Owner getOwnerType() { return ownerType; }

    public Long getOwnerId() { return ownerId; }

    public Long getTeamId() { return teamId; }

    public String getContentType() { return contentType; }

    public byte[] getData() { return data; }

    public Instant getUpdatedAt() { return updatedAt; }

    // Changes whenever the photo is replaced, so the app can tell a cached image is out of date.
    public long version() { return updatedAt.toEpochMilli(); }
}
