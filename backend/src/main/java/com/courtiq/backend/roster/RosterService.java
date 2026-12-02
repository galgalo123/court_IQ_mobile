package com.courtiq.backend.roster;

import com.courtiq.backend.team.TeamMember;
import com.courtiq.backend.team.TeamMemberRepository;
import com.courtiq.backend.user.Role;
import com.courtiq.backend.user.User;
import com.courtiq.backend.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// Keeps the roster and player accounts in step.
@Service
public class RosterService {

    private final RosterPlayerRepository roster;
    private final TeamMemberRepository memberships;
    private final UserRepository users;

    public RosterService(RosterPlayerRepository roster, TeamMemberRepository memberships, UserRepository users) {
        this.roster = roster;
        this.memberships = memberships;
        this.users = users;
    }

    // Called when a player joins with the team code. If the manager already added them with the same phone
    // number, that roster entry is linked to the new account; otherwise a new roster entry is created.
    @Transactional
    public RosterPlayer linkOrCreate(User player, Long teamId) {
        if (roster.existsByTeamIdAndUserId(teamId, player.getId())) {
            return roster.findByTeamId(teamId).stream()
                    .filter(r -> player.getId().equals(r.getUserId())).findFirst().orElseThrow();
        }
        RosterPlayer entry = player.getPhone() == null ? null
                : roster.findFirstByTeamIdAndPhoneAndUserIdIsNull(teamId, player.getPhone()).orElse(null);
        if (entry != null) {
            entry.setUserId(player.getId());
            if (entry.getPosition() == null) entry.setPosition(player.getPosition());
            entry.setActive(true);
            return roster.save(entry);
        }
        return roster.save(new RosterPlayer(teamId, player.getName(), player.getPosition(), null,
                player.getPhone(), player.getId()));
    }

    // Puts any player account on the team that isn't on the roster yet onto it. Covers players who joined
    // before the roster existed.
    @Transactional
    public void syncMembers(Long teamId) {
        for (TeamMember member : memberships.findByTeamId(teamId)) {
            if (roster.existsByTeamIdAndUserId(teamId, member.getUserId())) continue;
            users.findById(member.getUserId())
                    .filter(user -> user.getRole() == Role.PLAYER)
                    .ifPresent(user -> linkOrCreate(user, teamId));
        }
    }
}
