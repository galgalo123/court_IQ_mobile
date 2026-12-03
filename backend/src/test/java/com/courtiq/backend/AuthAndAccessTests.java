package com.courtiq.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

// Sign-in, login tokens, permissions, staff approval and passwords.
class AuthAndAccessTests extends ApiTestSupport {

    @Test
    void requestsWithoutAValidTokenAreRefused() throws Exception {
        Account m = manager();
        assertThat(get("/api/teams/" + m.teamId(), null).status()).isEqualTo(401);
        assertThat(get("/api/teams/" + m.teamId(), "made-up").status()).isEqualTo(401);
        assertThat(get("/api/teams/" + m.teamId(), m.token()).status()).isEqualTo(200);
    }

    @Test
    void healthCheckIsPublic() throws Exception {
        assertThat(get("/api/health", null).status()).isEqualTo(200);
    }

    @Test
    void signInWithPhoneInAnyFormatReturnsATokenAndTheTeam() throws Exception {
        Account m = manager();
        String international = "+254" + m.phone().substring(1);
        Res r = post("/api/auth/sign-in", null, "{\"identifier\":\"" + international + "\",\"password\":\"" + PASSWORD + "\"}");
        assertThat(r.status()).isEqualTo(200);
        assertThat((String) r.read("$.token")).isNotBlank();
        assertThat(r.id("$.team.id")).isEqualTo(m.teamId());
        assertThat(post("/api/auth/sign-in", null, "{\"identifier\":\"" + m.phone() + "\",\"password\":\"wrong-pass\"}").status()).isEqualTo(401);
    }

    @Test
    void meDescribesTheTokenOwner() throws Exception {
        Account m = manager();
        Res me = get("/api/auth/me", m.token());
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.id("$.id")).isEqualTo(m.userId());
        assertThat((Boolean) me.read("$.manager")).isTrue();
    }

    @Test
    void nobodyCanActAsSomeoneElseBySendingTheirUserId() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        // The player sends the manager's id to edit the team.
        Res r = put("/api/teams/" + m.teamId(), p.token(), "{\"userId\":" + m.userId() + ",\"name\":\"Hacked\"}");
        assertThat(r.status()).isEqualTo(403);
        // The manager sends the player's id to read data as them.
        assertThat(get("/api/teams/" + m.teamId() + "/season?userId=" + p.userId(), m.token()).status()).isEqualTo(403);
        assertThat(get("/api/teams/" + m.teamId() + "/season?userId=" + p.userId(), p.token()).status()).isEqualTo(200);
    }

    @Test
    void membersOfOneTeamCannotSeeAnotherTeam() throws Exception {
        Account a = manager();
        Account b = manager();
        assertThat(get("/api/teams/" + b.teamId(), a.token()).status()).isEqualTo(403);
        assertThat(get("/api/teams/" + b.teamId() + "/members", a.token()).status()).isEqualTo(403);
        assertThat(get("/api/teams/" + b.teamId() + "/fixtures?userId=" + a.userId(), a.token()).status()).isEqualTo(403);
    }

    @Test
    void profilesCanOnlyBeChangedByTheirOwner() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        String body = "{\"gender\":\"men\",\"position\":\"POINT_GUARD\",\"heightInches\":75}";
        assertThat(post("/api/users/" + p.userId() + "/profile", m.token(), body).status()).isEqualTo(403);
        assertThat(post("/api/users/" + p.userId() + "/profile", p.token(), body).status()).isEqualTo(200);
        assertThat(get("/api/users/" + p.userId(), m.token()).status()).isEqualTo(200);
    }

    @Test
    void coachesAndDoctorsWaitForTheManagersApproval() throws Exception {
        Account m = manager();
        Account doc = join(m, "MEDICAL");
        Account p = join(m, "PLAYER");

        assertThat((Boolean) get("/api/auth/me", doc.token()).read("$.approved")).isFalse();
        assertThat(get("/api/teams/" + m.teamId() + "/injuries?userId=" + doc.userId(), doc.token()).status()).isEqualTo(403);
        assertThat(get("/api/teams/" + m.teamId(), doc.token()).status()).isEqualTo(403);

        List<Boolean> waiting = get("/api/teams/" + m.teamId() + "/members", m.token()).read("$[?(@.userId == " + doc.userId() + ")].approved");
        assertThat(waiting).containsExactly(false);

        assertThat(post("/api/teams/" + m.teamId() + "/members/" + doc.userId() + "/approve", p.token(), null).status()).isEqualTo(403);
        approve(m, doc);
        assertThat(get("/api/teams/" + m.teamId() + "/injuries?userId=" + doc.userId(), doc.token()).status()).isEqualTo(200);
    }

    @Test
    void decliningSomeoneSignsThemOut() throws Exception {
        Account m = manager();
        Account coach = join(m, "COACH");
        assertThat(delete("/api/teams/" + m.teamId() + "/members/" + m.userId(), m.token()).status()).isEqualTo(400);
        assertThat(delete("/api/teams/" + m.teamId() + "/members/" + coach.userId(), m.token()).status()).isEqualTo(204);
        assertThat(get("/api/auth/me", coach.token()).status()).isEqualTo(401);
    }

    @Test
    void signOutEndsOnlyThisDevice() throws Exception {
        Account m = manager();
        String second = post("/api/auth/sign-in", null, "{\"identifier\":\"" + m.phone() + "\",\"password\":\"" + PASSWORD + "\"}").read("$.token");
        assertThat(post("/api/auth/sign-out", m.token(), null).status()).isEqualTo(204);
        assertThat(get("/api/auth/me", m.token()).status()).isEqualTo(401);
        assertThat(get("/api/auth/me", second).status()).isEqualTo(200);
    }

    @Test
    void managerResetCodeLetsAPlayerSetANewPassword() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        Res code = post("/api/teams/" + m.teamId() + "/members/" + p.userId() + "/reset-code", m.token(), null);
        assertThat(code.status()).isEqualTo(201);
        String c = code.read("$.code");
        assertThat(c).matches("\\d{6}");

        String wrong = c.equals("000000") ? "111111" : "000000";
        assertThat(post("/api/auth/reset-password", null, reset(p.phone(), wrong, "newpassword1")).status()).isEqualTo(400);
        assertThat(post("/api/auth/reset-password", null, reset(p.phone(), c, "short")).status()).isEqualTo(400);
        assertThat(post("/api/auth/reset-password", null, reset(p.phone(), c, "newpassword1")).status()).isEqualTo(204);

        // Old sessions end, the old password stops working and the new one works. The code works only once.
        assertThat(get("/api/auth/me", p.token()).status()).isEqualTo(401);
        assertThat(post("/api/auth/sign-in", null, "{\"identifier\":\"" + p.phone() + "\",\"password\":\"" + PASSWORD + "\"}").status()).isEqualTo(401);
        assertThat(post("/api/auth/sign-in", null, "{\"identifier\":\"" + p.phone() + "\",\"password\":\"newpassword1\"}").status()).isEqualTo(200);
        assertThat(post("/api/auth/reset-password", null, reset(p.phone(), c, "another-pass")).status()).isEqualTo(400);
    }

    @Test
    void aResetCodeStopsWorkingAfterFiveWrongTries() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        String c = post("/api/teams/" + m.teamId() + "/members/" + p.userId() + "/reset-code", m.token(), null).read("$.code");
        String wrong = c.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) post("/api/auth/reset-password", null, reset(p.phone(), wrong, "newpassword1"));
        assertThat(post("/api/auth/reset-password", null, reset(p.phone(), c, "newpassword1")).status()).isEqualTo(400);
    }

    @Test
    void onlyTheManagerMakesCodesAndOnlyTheCoachMakesOneForTheManager() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        Account coach = join(m, "COACH");
        approve(m, coach);
        assertThat(post("/api/teams/" + m.teamId() + "/members/" + coach.userId() + "/reset-code", p.token(), null).status()).isEqualTo(403);
        assertThat(post("/api/teams/" + m.teamId() + "/members/" + m.userId() + "/reset-code", m.token(), null).status()).isEqualTo(400);
        assertThat(post("/api/teams/" + m.teamId() + "/members/" + m.userId() + "/reset-code", p.token(), null).status()).isEqualTo(403);
        assertThat(post("/api/teams/" + m.teamId() + "/members/" + m.userId() + "/reset-code", coach.token(), null).status()).isEqualTo(201);
    }

    @Test
    void changingYourPasswordKeepsThisDeviceSignedIn() throws Exception {
        Account m = manager();
        String other = post("/api/auth/sign-in", null, "{\"identifier\":\"" + m.phone() + "\",\"password\":\"" + PASSWORD + "\"}").read("$.token");
        assertThat(post("/api/auth/change-password", m.token(), "{\"currentPassword\":\"nope-nope\",\"newPassword\":\"newpassword1\"}").status()).isEqualTo(400);
        assertThat(post("/api/auth/change-password", m.token(), "{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"newpassword1\"}").status()).isEqualTo(204);
        assertThat(get("/api/auth/me", m.token()).status()).isEqualTo(200);
        assertThat(get("/api/auth/me", other).status()).isEqualTo(401);
    }

    private static String reset(String phone, String code, String password) {
        return "{\"identifier\":\"" + phone + "\",\"code\":\"" + code + "\",\"newPassword\":\"" + password + "\"}";
    }
}
