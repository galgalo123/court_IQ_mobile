package com.courtiq.backend.team;

import com.courtiq.backend.auth.CurrentUser;
import com.courtiq.backend.user.Role;
import com.courtiq.backend.user.User;
import com.courtiq.backend.user.UserRepository;
import org.springframework.stereotype.Component;

// Answers "who may do what" on a team. Every check is for the signed-in user only: the app still sends
// its user id with each request, and a request whose user id isn't the one behind its login token is
// refused, so nobody can act as someone else. Coaches and doctors count as members only once the
// manager has approved them.
@Component
public class TeamAccess {

    private final TeamMemberRepository memberships;
    private final UserRepository users;

    public TeamAccess(TeamMemberRepository memberships, UserRepository users) {
        this.memberships = memberships;
        this.users = users;
    }

    public boolean isManager(Long userId, Long teamId) {
        return CurrentUser.is(userId) && teamId != null && memberships.existsByUserIdAndTeamIdAndManagerTrue(userId, teamId);
    }

    public boolean isMember(Long userId, Long teamId) {
        return CurrentUser.is(userId) && teamId != null && memberships.existsByUserIdAndTeamId(userId, teamId)
                && users.findById(userId).map(User::isApproved).orElse(false);
    }

    // isMember for the signed-in user, for requests that don't send a user id.
    public boolean callerIsMember(Long teamId) {
        return isMember(CurrentUser.id(), teamId);
    }

    // The team doctor: the only person who sees and edits detailed medical records.
    public boolean isMedical(Long userId, Long teamId) {
        return hasRole(userId, teamId, Role.MEDICAL);
    }

    public boolean isCoach(Long userId, Long teamId) {
        return hasRole(userId, teamId, Role.COACH);
    }

    // Manager, head coach or team doctor: may see which body part an injured player has hurt.
    public boolean isStaff(Long userId, Long teamId) {
        return isManager(userId, teamId) || hasRole(userId, teamId, Role.COACH) || hasRole(userId, teamId, Role.MEDICAL);
    }

    private boolean hasRole(Long userId, Long teamId, Role role) {
        return isMember(userId, teamId) && users.findById(userId).map(u -> u.getRole() == role).orElse(false);
    }
}
