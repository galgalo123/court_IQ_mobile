package com.courtiq.backend.medical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

// An injury recorded by the team doctor. While it is open the player is not fully available; only the
// doctor can clear them. Treatment and notes are for the doctor only; playerNote is what the player sees.
@Entity
@Table(name = "injuries")
public class Injury {

    // OUT: can't train or play. RECOVERING: rehab only. RESTRICTED: can train with limits. CLEARED: closed.
    public enum Status { OUT, RECOVERING, RESTRICTED, CLEARED }

    public enum Severity { MINOR, MODERATE, SEVERE }

    public enum Unit { DAYS, WEEKS, MONTHS }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(name = "roster_player_id", nullable = false)
    private Long rosterPlayerId;

    @Column(name = "body_part", nullable = false, length = 40)
    private String bodyPart;

    // The doctor's description of the injury.
    @Column(length = 500)
    private String diagnosis;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Severity severity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Status status;

    @Column(name = "injured_on", nullable = false)
    private LocalDate injuredOn;

    // Expected time out, for example 3 WEEKS, and the return date it gives.
    @Column(name = "expected_out")
    private Integer expectedOut;

    @Enumerated(EnumType.STRING)
    @Column(name = "expected_out_unit", length = 8)
    private Unit expectedOutUnit;

    @Column(name = "expected_return")
    private LocalDate expectedReturn;

    @Column(length = 1000)
    private String treatment;

    @Column(name = "doctor_notes", length = 2000)
    private String doctorNotes;

    // Recovery information the doctor chooses to share with the player.
    @Column(name = "player_note", length = 1000)
    private String playerNote;

    @Column(name = "follow_up_on")
    private LocalDate followUpOn;

    @Column(name = "cleared_on")
    private LocalDate clearedOn;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    // Who last changed the record, and when.
    @Column(name = "updated_by", nullable = false)
    private Long updatedBy;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Injury() {
    }

    public Injury(Long teamId, Long rosterPlayerId, Long doctorId) {
        this.teamId = teamId;
        this.rosterPlayerId = rosterPlayerId;
        this.createdBy = doctorId;
        this.updatedBy = doctorId;
        this.updatedAt = Instant.now();
        this.status = Status.OUT;
    }

    // Sets the expected time out and works out the return date from the injury date.
    public void setExpectedOut(Integer amount, Unit unit) {
        this.expectedOut = amount;
        this.expectedOutUnit = unit;
        if (amount == null || unit == null || injuredOn == null) {
            this.expectedReturn = null;
            return;
        }
        this.expectedReturn = switch (unit) {
            case DAYS -> injuredOn.plusDays(amount);
            case WEEKS -> injuredOn.plusWeeks(amount);
            case MONTHS -> injuredOn.plusMonths(amount);
        };
    }

    public void touch(Long userId) {
        this.updatedBy = userId;
        this.updatedAt = Instant.now();
    }

    public boolean isOpen() { return status != Status.CLEARED; }

    public Long getId() { return id; }
    public Long getTeamId() { return teamId; }
    public Long getRosterPlayerId() { return rosterPlayerId; }
    public String getBodyPart() { return bodyPart; }
    public void setBodyPart(String bodyPart) { this.bodyPart = bodyPart; }
    public String getDiagnosis() { return diagnosis; }
    public void setDiagnosis(String diagnosis) { this.diagnosis = diagnosis; }
    public Severity getSeverity() { return severity; }
    public void setSeverity(Severity severity) { this.severity = severity; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public LocalDate getInjuredOn() { return injuredOn; }
    public void setInjuredOn(LocalDate injuredOn) { this.injuredOn = injuredOn; }
    public Integer getExpectedOut() { return expectedOut; }
    public Unit getExpectedOutUnit() { return expectedOutUnit; }
    public LocalDate getExpectedReturn() { return expectedReturn; }
    public String getTreatment() { return treatment; }
    public void setTreatment(String treatment) { this.treatment = treatment; }
    public String getDoctorNotes() { return doctorNotes; }
    public void setDoctorNotes(String doctorNotes) { this.doctorNotes = doctorNotes; }
    public String getPlayerNote() { return playerNote; }
    public void setPlayerNote(String playerNote) { this.playerNote = playerNote; }
    public LocalDate getFollowUpOn() { return followUpOn; }
    public void setFollowUpOn(LocalDate followUpOn) { this.followUpOn = followUpOn; }
    public LocalDate getClearedOn() { return clearedOn; }
    public void setClearedOn(LocalDate clearedOn) { this.clearedOn = clearedOn; }
    public Long getCreatedBy() { return createdBy; }
    public Long getUpdatedBy() { return updatedBy; }
    public Instant getUpdatedAt() { return updatedAt; }
}
