package com.courtiq.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.Base64;
import java.util.List;
import com.courtiq.backend.league.Leagues;
import com.courtiq.backend.league.TeamDirectory;
import java.util.LinkedHashSet;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

// Team codes, the roster, the team doctor's records, photos and game film.
class TeamDataTests extends ApiTestSupport {

    // A real 1x1 PNG image.
    private static final String PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    @Test
    void replacingTheTeamCodeStopsTheOldOneWorking() throws Exception {
        Account m = manager();
        assertThat((Boolean) get("/api/onboarding/invitations/" + m.code(), null).read("$.valid")).isTrue();
        Res reset = post("/api/teams/" + m.teamId() + "/invitation/reset?userId=" + m.userId(), m.token(), null);
        assertThat(reset.status()).isEqualTo(201);
        assertThat((Boolean) get("/api/onboarding/invitations/" + m.code(), null).read("$.valid")).isFalse();
        assertThat((Boolean) get("/api/onboarding/invitations/" + reset.read("$.code"), null).read("$.valid")).isTrue();
    }

    @Test
    void nobodyCanJoinAsAManager() throws Exception {
        Account m = manager();
        Res r = post("/api/onboarding/join", null, """
                {"code":"%s","name":"Sneaky","email":"s%s@example.com","phone":"%s","password":"%s","role":"MANAGER"}
                """.formatted(m.code(), phone(), phone(), PASSWORD));
        assertThat(r.status()).isEqualTo(400);
    }

    @Test
    void aPlayerJoiningWithTheirPhoneIsLinkedToTheirRosterEntry() throws Exception {
        Account m = manager();
        String phone = phone();
        post("/api/teams/" + m.teamId() + "/roster", m.token(),
                "{\"userId\":%d,\"name\":\"Amani Otieno\",\"position\":\"CENTRE\",\"jersey\":7,\"phone\":\"%s\"}".formatted(m.userId(), phone));
        Res joined = post("/api/onboarding/join", null, """
                {"code":"%s","name":"Amani Otieno","email":"a%s@example.com","phone":"%s","password":"%s","role":"PLAYER",
                 "gender":"men","position":"CENTRE","heightInches":80}
                """.formatted(m.code(), phone, phone, PASSWORD));
        assertThat(joined.status()).isEqualTo(201);
        List<Object> roster = get("/api/teams/" + m.teamId() + "/roster?userId=" + m.userId(), m.token()).read("$");
        List<Boolean> linked = get("/api/teams/" + m.teamId() + "/roster?userId=" + m.userId(), m.token()).read("$[*].hasAccount");
        assertThat(roster).hasSize(1);
        assertThat(linked).containsExactly(true);
    }

    @Test
    void onlyTheDoctorSeesMedicalDetailsAndEveryoneSeesAvailability() throws Exception {
        Account m = manager();
        Account doc = join(m, "MEDICAL");
        approve(m, doc);
        Account p = join(m, "PLAYER");
        long player = rosterPlayer(m, "Amani Otieno", 7);
        String injury = """
                {"userId":%d,"rosterPlayerId":%d,"bodyPart":"Ankle","diagnosis":"Sprain","severity":"MODERATE","status":"OUT",
                 "injuredOn":"%s","expectedOut":2,"expectedOutUnit":"WEEKS","treatment":"Rest","doctorNotes":"private","playerNote":"Ice it"}
                """;
        assertThat(post("/api/teams/" + m.teamId() + "/injuries", p.token(), injury.formatted(p.userId(), player, LocalDate.now())).status()).isEqualTo(403);
        assertThat(post("/api/teams/" + m.teamId() + "/injuries", doc.token(), injury.formatted(doc.userId(), player, LocalDate.now().plusDays(1))).status()).isEqualTo(400);
        Res created = post("/api/teams/" + m.teamId() + "/injuries", doc.token(), injury.formatted(doc.userId(), player, LocalDate.now()));
        assertThat(created.status()).isEqualTo(201);

        assertThat(get("/api/teams/" + m.teamId() + "/injuries?userId=" + p.userId(), p.token()).status()).isEqualTo(403);
        Res availability = get("/api/teams/" + m.teamId() + "/availability?userId=" + p.userId(), p.token());
        assertThat(availability.status()).isEqualTo(200);
        assertThat(availability.body()).doesNotContain("private").doesNotContain("Sprain");
        List<String> status = availability.read("$[?(@.rosterPlayerId == " + player + ")].status");
        assertThat(status).containsExactly("OUT");

        // The manager can't clear the player; the doctor can.
        long id = created.id("$.id");
        assertThat(post("/api/injuries/" + id + "/clear", m.token(), "{\"userId\":" + m.userId() + "}").status()).isEqualTo(403);
        assertThat(post("/api/injuries/" + id + "/clear", doc.token(), "{\"userId\":" + doc.userId() + "}").status()).isEqualTo(200);
    }

    @Test
    void injuredPlayersCannotBePickedForALineUp() throws Exception {
        Account m = manager();
        Account doc = join(m, "MEDICAL");
        approve(m, doc);
        long player = rosterPlayer(m, "Amani Otieno", 7);
        long f = fixture(m, "Thunder");
        post("/api/teams/" + m.teamId() + "/injuries", doc.token(), """
                {"userId":%d,"rosterPlayerId":%d,"bodyPart":"Knee","severity":"SEVERE","status":"OUT","injuredOn":"%s"}
                """.formatted(doc.userId(), player, LocalDate.now()));
        String lineup = "{\"userId\":%d,\"players\":[{\"rosterPlayerId\":%d,\"jersey\":7,\"starter\":true}]}".formatted(m.userId(), player);
        assertThat(put("/api/fixtures/" + f + "/lineup", m.token(), lineup).status()).isEqualTo(400);
    }

    @Test
    void photosFollowWhoMayChangeThem() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        Account outsider = manager();
        String photo = "{\"userId\":%d,\"contentType\":\"image/png\",\"base64\":\"" + PNG + "\"}";
        assertThat(put("/api/photos/user/" + p.userId(), m.token(), photo.formatted(m.userId())).status()).isEqualTo(403);
        assertThat(put("/api/photos/user/" + p.userId(), p.token(), photo.formatted(p.userId())).status()).isEqualTo(200);
        assertThat(put("/api/photos/team/" + m.teamId(), p.token(), photo.formatted(p.userId())).status()).isEqualTo(403);
        assertThat(put("/api/photos/team/" + m.teamId(), m.token(), photo.formatted(m.userId())).status()).isEqualTo(200);
        assertThat(put("/api/photos/user/" + p.userId(), p.token(),
                "{\"userId\":%d,\"contentType\":\"image/gif\",\"base64\":\"%s\"}".formatted(p.userId(), PNG)).status()).isEqualTo(400);
        String tooBig = Base64.getEncoder().encodeToString(new byte[3 * 1024 * 1024 + 10]);
        assertThat(put("/api/photos/user/" + p.userId(), p.token(),
                "{\"userId\":%d,\"contentType\":\"image/png\",\"base64\":\"%s\"}".formatted(p.userId(), tooBig)).status()).isEqualTo(400);

        // Teammates can load the picture (with the token in the address, as image players do); outsiders can't.
        assertThat(get("/api/photos/user/" + p.userId() + "?access_token=" + m.token(), null).status()).isEqualTo(200);
        assertThat(get("/api/photos/user/" + p.userId() + "?access_token=" + outsider.token(), null).status()).isEqualTo(404);
        assertThat(get("/api/photos/user/" + p.userId(), null).status()).isEqualTo(401);
    }

    @Test
    void gameFilmCanBeLinkedOrUploadedAndStreamedWithSeeking() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        long f = fixture(m, "Thunder");
        String link = "{\"userId\":%d,\"title\":\"Full game\",\"url\":\"%s\"}";
        assertThat(post("/api/fixtures/" + f + "/footage/link", p.token(), link.formatted(p.userId(), "https://youtu.be/aBcDeFgHiJk")).status()).isEqualTo(403);
        assertThat(post("/api/fixtures/" + f + "/footage/link", m.token(), link.formatted(m.userId(), "ftp://files/game.mp4")).status()).isEqualTo(400);
        assertThat(post("/api/fixtures/" + f + "/footage/link", m.token(), link.formatted(m.userId(), "https://youtu.be/aBcDeFgHiJk")).status()).isEqualTo(201);

        byte[] video = new byte[5000];
        for (int i = 0; i < video.length; i++) video[i] = (byte) i;
        var upload = MockMvcRequestBuilders.multipart("/api/fixtures/" + f + "/footage/video")
                .file(new MockMultipartFile("file", "clip.mp4", "video/mp4", video))
                .param("userId", String.valueOf(m.userId()))
                .param("title", "Highlights");
        Res uploaded = send(upload, m.token(), null);
        assertThat(uploaded.status()).isEqualTo(201);
        String path = uploaded.read("$.videoPath");

        var range = MockMvcRequestBuilders.get(path).header("Range", "bytes=0-99");
        var response = mvc.perform(range.header("Authorization", "Bearer " + p.token())).andReturn().getResponse();
        assertThat(response.getStatus()).isEqualTo(206);
        assertThat(response.getContentAsByteArray()).hasSize(100);

        List<Object> film = get("/api/fixtures/" + f + "/footage?userId=" + p.userId(), p.token()).read("$");
        assertThat(film).hasSize(2);
        long id = uploaded.id("$.id");
        assertThat(delete("/api/footage/" + id + "?userId=" + p.userId(), p.token()).status()).isEqualTo(403);
        assertThat(delete("/api/footage/" + id + "?userId=" + m.userId(), m.token()).status()).isEqualTo(204);
    }

    @Test
    void everyListedTeamIsInValidLeaguesForItsGender() {
        for (TeamDirectory.Entry e : TeamDirectory.TEAMS) {
            assertThat(Leagues.problem(new LinkedHashSet<>(e.leagueIds()), e.gender())).as(e.name()).isNull();
        }
        assertThat(TeamDirectory.TEAMS.stream().map(TeamDirectory.Entry::id).distinct().count()).isEqualTo(TeamDirectory.TEAMS.size());
    }

    @Test
    void theTeamListMarksClubsAlreadyOnCourtIQ() throws Exception {
        String phone = phone();
        post("/api/onboarding/manager", null, """
                {"name":"Shields Manager","email":"s%s@example.com","phone":"%s","password":"%s","teamName":"stanbic  shields",
                 "gender":"men","leagueIds":["kbf-premier-men"],"country":"Kenya","city":"Nairobi","homeVenue":"Gym"}
                """.formatted(phone, phone, PASSWORD));
        Res men = get("/api/onboarding/directory?gender=men", null);
        assertThat(men.status()).isEqualTo(200);
        List<Boolean> shields = men.read("$[?(@.id == 'stanbic-shields')].onCourtIQ");
        List<Boolean> thunder = men.read("$[?(@.id == 'nairobi-city-thunder')].onCourtIQ");
        assertThat(shields).containsExactly(true);
        assertThat(thunder).containsExactly(false);
        List<String> womenGenders = get("/api/onboarding/directory?gender=women", null).read("$[*].gender");
        assertThat(womenGenders).isNotEmpty().allMatch("women"::equals);
    }

    @Test
    void onlyTheManagerAndCoachCanReadAndWritePlayerNotes() throws Exception {
        Account m = manager();
        Account coach = join(m, "COACH");
        approve(m, coach);
        Account doc = join(m, "MEDICAL");
        approve(m, doc);
        Account p = join(m, "PLAYER");
        long player = rosterPlayer(m, "Amani Otieno", 7);

        Res byCoach = post("/api/roster/" + player + "/notes", coach.token(), "{\"body\":\"Work on left-hand finishes\"}");
        assertThat(byCoach.status()).isEqualTo(201);
        assertThat(post("/api/roster/" + player + "/notes", m.token(), "{\"body\":\"Starting Saturday\"}").status()).isEqualTo(201);
        assertThat(post("/api/roster/" + player + "/notes", m.token(), "{\"body\":\"  \"}").status()).isEqualTo(400);
        assertThat(post("/api/roster/" + player + "/notes", m.token(), "{\"body\":\"" + "x".repeat(1001) + "\"}").status()).isEqualTo(400);

        List<String> bodies = get("/api/roster/" + player + "/notes", coach.token()).read("$[*].body");
        assertThat(bodies).containsExactly("Starting Saturday", "Work on left-hand finishes");
        assertThat(get("/api/roster/" + player + "/notes", p.token()).status()).isEqualTo(403);
        assertThat(get("/api/roster/" + player + "/notes", doc.token()).status()).isEqualTo(403);
        assertThat(post("/api/roster/" + player + "/notes", p.token(), "{\"body\":\"hi\"}").status()).isEqualTo(403);

        long noteId = byCoach.id("$.id");
        assertThat(delete("/api/notes/" + noteId, p.token()).status()).isEqualTo(403);
        assertThat(delete("/api/notes/" + noteId, coach.token()).status()).isEqualTo(204);
    }
}
