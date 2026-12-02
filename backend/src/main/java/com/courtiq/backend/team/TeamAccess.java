package com.courtiq.backend.team;

import org.springframework.stereotype.Component;

// Answers "who may do what" on a team. The caller's user id stands in for a login token until
// authentication is added, so these checks keep honest clients honest but are not yet secure.
@Component
public class TeamAccess {

    private final TeamMemberRepository memberships;

    public TeamAccess(TeamMemberRepository memberships) {
        this.memberships = memberships;
    }

    public boolean isManager(Long userId, Long teamId) {
        return userId != null && teamId != null && memberships.existsByUserIdAndTeamIdAndManagerTrue(userId, teamId);
    }

    public boolean isMember(Long userId, Long teamId) {
        return userId != null && teamId != null && memberships.existsByUserIdAndTeamId(userId, teamId);
    }
}
