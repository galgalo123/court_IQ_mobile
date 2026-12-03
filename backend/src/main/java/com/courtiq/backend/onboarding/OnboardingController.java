package com.courtiq.backend.onboarding;

import com.courtiq.backend.auth.Sessions;
import com.courtiq.backend.league.Leagues;
import com.courtiq.backend.league.TeamDirectory;
import com.courtiq.backend.roster.RosterService;
import com.courtiq.backend.team.Invitation;
import com.courtiq.backend.team.InvitationCodes;
import com.courtiq.backend.team.InvitationRepository;
import com.courtiq.backend.team.Team;
import com.courtiq.backend.team.TeamMember;
import com.courtiq.backend.team.TeamMemberRepository;
import com.courtiq.backend.team.TeamRepository;
import com.courtiq.backend.team.TeamView;
import com.courtiq.backend.user.PhoneNumbers;
import com.courtiq.backend.user.Position;
import com.courtiq.backend.user.Role;
import com.courtiq.backend.user.User;
import com.courtiq.backend.user.UserRepository;
import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/onboarding")
public class OnboardingController {

    private static final Set<String> GENDERS = Set.of("men", "women");
    // Everyone except the manager joins with the team code. Each team has exactly one manager.
    private static final Set<Role> JOIN_ROLES = Set.of(Role.PLAYER, Role.COACH, Role.MEDICAL);
    private static final int MIN_HEIGHT_INCHES = 48; // 4 ft 0 in
    private static final int MAX_HEIGHT_INCHES = 96; // 8 ft 0 in

    private final UserRepository users;
    private final TeamRepository teams;
    private final TeamMemberRepository memberships;
    private final InvitationRepository invitations;
    private final PasswordEncoder passwordEncoder;
    private final RosterService roster;
    private final Sessions sessions;

    public OnboardingController(UserRepository users, TeamRepository teams, TeamMemberRepository memberships,
                                InvitationRepository invitations, PasswordEncoder passwordEncoder, RosterService roster,
                                Sessions sessions) {
        this.users = users;
        this.teams = teams;
        this.memberships = memberships;
        this.invitations = invitations;
        this.passwordEncoder = passwordEncoder;
        this.roster = roster;
        this.sessions = sessions;
    }

    public record ManagerRequest(String name, String email, String phone, String password,
                                 String teamName, String gender, List<String> leagueIds,
                                 String country, String city, String homeVenue) {}

    public record ManagerResponse(Long userId, String name, String email, String role, TeamView team, String code,
                                  String token) {}

    public record JoinRequest(String code, String name, String email, String phone, String password, String role,
                              String gender, String position, Integer heightInches, LocalDate dateOfBirth) {}

    public record JoinResponse(Long userId, String name, String email, String role, boolean approved, TeamView team,
                               String token) {}

    public record CodePreview(boolean valid, String reason, String teamName, String gender, List<String> leagueIds) {}

    // Creates the manager's account, their team, their membership and the team code, all at once.
    @PostMapping("/manager")
    @Transactional
    public ResponseEntity<?> registerManager(@RequestBody ManagerRequest r) {
        String problem = accountProblem(r.name(), r.email(), r.phone(), r.password());
        if (problem != null) return badRequest(problem);

        if (isBlank(r.teamName())) return badRequest("team name is required");
        if (!isGender(r.gender())) return badRequest("gender must be men or women");
        Set<String> leagueIds = r.leagueIds() == null ? Set.of() : new LinkedHashSet<>(r.leagueIds());
        String leagueProblem = Leagues.problem(leagueIds, r.gender());
        if (leagueProblem != null) return badRequest(leagueProblem);

        String email = r.email().trim().toLowerCase();
        String phone = PhoneNumbers.normalize(r.phone());
        if (users.existsByEmail(email)) return conflict("an account with this email already exists");
        if (users.existsByPhone(phone)) return conflict("an account with this phone number already exists");

        User user = new User(r.name().trim(), email, phone, passwordEncoder.encode(r.password()), Role.MANAGER);
        user = users.save(user);

        Team team = teams.save(new Team(r.teamName().trim(), r.gender(), leagueIds,
                blankToNull(r.country()), blankToNull(r.city()), blankToNull(r.homeVenue())));
        memberships.save(new TeamMember(user.getId(), team.getId(), true));

        Invitation invitation = invitations.save(new Invitation(InvitationCodes.create(), team.getId()));

        return ResponseEntity.status(HttpStatus.CREATED).body(new ManagerResponse(
                user.getId(), user.getName(), user.getEmail(), Role.MANAGER.name(), TeamView.of(team),
                invitation.getCode(), sessions.issue(user.getId())));
    }

    public record DirectoryTeam(String id, String name, String gender, List<String> leagueIds, String city, String note,
                                boolean onCourtIQ) {}

    // Known clubs for one gender, for the "find your team" step. onCourtIQ marks clubs that already have a
    // team here, so a second manager is pointed to the team code instead of creating a duplicate.
    @GetMapping("/directory")
    public ResponseEntity<?> directory(@org.springframework.web.bind.annotation.RequestParam String gender) {
        if (!isGender(gender)) return badRequest("gender must be men or women");
        Set<String> registered = new java.util.HashSet<>();
        for (Team t : teams.findAll()) if (gender.equals(t.getGender())) registered.add(TeamDirectory.key(t.getName()));
        List<DirectoryTeam> list = TeamDirectory.TEAMS.stream()
                .filter(e -> e.gender().equals(gender))
                .map(e -> new DirectoryTeam(e.id(), e.name(), e.gender(), e.leagueIds(), e.city(), e.note(),
                        registered.contains(TeamDirectory.key(e.name()))))
                .toList();
        return ResponseEntity.ok(list);
    }

    // Shows the team a code belongs to, so the person can confirm it before joining.
    @GetMapping("/invitations/{code}")
    public ResponseEntity<CodePreview> preview(@PathVariable String code) {
        Invitation invitation = invitations.findByCode(code.trim().toUpperCase()).orElse(null);
        if (invitation == null) {
            return ResponseEntity.ok(new CodePreview(false, "team code not found", null, null, null));
        }
        if (!invitation.isActive()) {
            return ResponseEntity.ok(new CodePreview(false,
                    "this team code has been replaced. Ask your manager for the new one", null, null, null));
        }
        Team team = teams.findById(invitation.getTeamId()).orElse(null);
        if (team == null) {
            return ResponseEntity.ok(new CodePreview(false, "the team for this code no longer exists", null, null, null));
        }
        return ResponseEntity.ok(new CodePreview(true, null, team.getName(), team.getGender(),
                List.copyOf(team.getLeagueIds())));
    }

    // Creates an account and adds it to the team behind the code. Players also save their profile.
    @PostMapping("/join")
    @Transactional
    public ResponseEntity<?> join(@RequestBody JoinRequest r) {
        if (isBlank(r.code())) return badRequest("team code is required");
        String problem = accountProblem(r.name(), r.email(), r.phone(), r.password());
        if (problem != null) return badRequest(problem);

        Role role = parseRole(r.role());
        if (role == null || !JOIN_ROLES.contains(role)) return badRequest("role must be PLAYER, COACH or MEDICAL");

        Invitation invitation = invitations.findByCode(r.code().trim().toUpperCase()).orElse(null);
        if (invitation == null) return notFound("team code not found");
        if (!invitation.isActive()) return gone("this team code has been replaced. Ask your manager for the new one");
        Team team = teams.findById(invitation.getTeamId()).orElse(null);
        if (team == null) return notFound("the team for this code no longer exists");

        Position position = null;
        if (role == Role.PLAYER) {
            if (!isGender(r.gender())) return badRequest("gender must be men or women");
            position = parsePosition(r.position());
            if (position == null) return badRequest("choose a valid position");
            if (r.heightInches() == null || r.heightInches() < MIN_HEIGHT_INCHES || r.heightInches() > MAX_HEIGHT_INCHES) {
                return badRequest("height must be between 4'0 and 8'0");
            }
            if (r.dateOfBirth() != null && r.dateOfBirth().isAfter(LocalDate.now())) {
                return badRequest("date of birth cannot be in the future");
            }
        }

        String email = r.email().trim().toLowerCase();
        String phone = PhoneNumbers.normalize(r.phone());
        if (users.existsByEmail(email)) return conflict("an account with this email already exists");
        if (users.existsByPhone(phone)) return conflict("an account with this phone number already exists");

        User user = new User(r.name().trim(), email, phone, passwordEncoder.encode(r.password()), role);
        if (role == Role.PLAYER) {
            user.updateProfile(r.gender(), position, r.heightInches(), r.dateOfBirth());
        }
        user = users.save(user);
        memberships.save(new TeamMember(user.getId(), team.getId(), false));
        // Players go straight onto the roster, linked to any entry the manager made with their phone number.
        if (role == Role.PLAYER) roster.linkOrCreate(user, team.getId());

        return ResponseEntity.status(HttpStatus.CREATED).body(new JoinResponse(
                user.getId(), user.getName(), user.getEmail(), role.name(), user.isApproved(), TeamView.of(team),
                sessions.issue(user.getId())));
    }

    private String accountProblem(String name, String email, String phone, String password) {
        if (isBlank(name)) return "name is required";
        if (isBlank(email) || !email.contains("@")) return "a valid email address is required";
        if (!PhoneNumbers.isValid(PhoneNumbers.normalize(phone))) {
            return "enter a valid phone number, for example 0712 345 678 or +44 7911 123456";
        }
        if (isBlank(password) || password.length() < 8) return "password must be at least 8 characters";
        return null;
    }

    private static Role parseRole(String raw) {
        if (isBlank(raw)) return null;
        try {
            return Role.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static Position parsePosition(String raw) {
        if (isBlank(raw)) return null;
        try {
            return Position.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static boolean isGender(String gender) {
        return gender != null && GENDERS.contains(gender);
    }

    private static ResponseEntity<String> badRequest(String message) {
        return ResponseEntity.badRequest().body(message);
    }

    private static ResponseEntity<String> conflict(String message) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(message);
    }

    private static ResponseEntity<String> notFound(String message) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(message);
    }

    private static ResponseEntity<String> gone(String message) {
        return ResponseEntity.status(HttpStatus.GONE).body(message);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String blankToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }
}
