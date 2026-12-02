package com.courtiq.backend.photo;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface PhotoRepository extends JpaRepository<Photo, Long> {

    Optional<Photo> findByOwnerTypeAndOwnerId(Photo.Owner ownerType, Long ownerId);

    // Which owners have a photo and its version, without loading the image bytes.
    @Query("select p.ownerType as ownerType, p.ownerId as ownerId, p.updatedAt as updatedAt from Photo p where p.teamId = :teamId")
    List<PhotoStamp> stampsForTeam(Long teamId);

    interface PhotoStamp {
        Photo.Owner getOwnerType();

        Long getOwnerId();

        java.time.Instant getUpdatedAt();
    }
}
