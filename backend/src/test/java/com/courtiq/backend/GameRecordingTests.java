package com.courtiq.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

// Fixtures, line-ups and the live event log: the core of recording a game.
class GameRecordingTests extends ApiTestSupport {

    @Test
    void onlyTheManagerSchedulesGamesAndOnlyInTheTeamsLeagues() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        String game = "{\"userId\":%d,\"leagueId\":\"%s\",\"opponent\":\"Ulinzi\",\"location\":\"Gym\",\"homeAway\":\"HOME\",\"startsAt\":\"2026-12-20T15:00:00Z\"}";
        assertThat(post("/api/teams/" + m.teamId() + "/fixtures", m.token(), game.formatted(m.userId(), "kbf-premier-women")).status()).isEqualTo(400);
        assertThat(post("/api/teams/" + m.teamId() + "/fixtures", p.token(), game.formatted(p.userId(), "kusa")).status()).isEqualTo(403);
        assertThat(post("/api/teams/" + m.teamId() + "/fixtures", m.token(), game.formatted(m.userId(), "kusa")).status()).isEqualTo(201);
        List<String> opponents = get("/api/teams/" + m.teamId() + "/fixtures?userId=" + p.userId(), p.token()).read("$[*].opponent");
        assertThat(opponents).containsExactly("Ulinzi");
    }

    @Test
    void eventsBuildTheScoreAndAResentEventIsStoredOnce() throws Exception {
        Account m = manager();
        long f = fixture(m, "Kenya Ports");
        long a = rosterPlayer(m, "Amani Otieno", 7);
        long b = rosterPlayer(m, "Baraka Mwangi", 5);
        String three = uuid();

        Res first = upload(m, f,
                event(uuid(), 1, "FG2_MADE", "US", a, null),
                event(three, 2, "FG3_MADE", "US", b, null),
                event(uuid(), 3, "ASSIST", "US", a, three),
                event(uuid(), 4, "FT_MADE", "OPP", 23L, null),
                event(uuid(), 5, "FG2_MADE", "OPP", null, null));
        assertThat(first.status()).isEqualTo(200);
        assertThat((Integer) first.read("$.teamScore")).isEqualTo(5);
        assertThat((Integer) first.read("$.opponentScore")).isEqualTo(3);
        assertThat((String) first.read("$.status")).isEqualTo("LIVE");

        // The phone lost its connection and sends the three-pointer again: it must not count twice.
        Res retry = upload(m, f, event(three, 2, "FG3_MADE", "US", b, null));
        assertThat((Integer) retry.read("$.teamScore")).isEqualTo(5);
        List<Object> events = get("/api/fixtures/" + f + "/events?userId=" + m.userId(), m.token()).read("$.events");
        assertThat(events).hasSize(5);
    }

    @Test
    void undoRemovesPointsAndEndingTheGameMakesItFinal() throws Exception {
        Account m = manager();
        long f = fixture(m, "Thunder");
        long a = rosterPlayer(m, "Amani Otieno", 7);
        String basket = uuid();
        upload(m, f, event(basket, 1, "FG2_MADE", "US", a, null), event(uuid(), 2, "FG3_MADE", "US", a, null));
        Res undone = upload(m, f, event(uuid(), 3, "VOID", "US", null, basket));
        assertThat((Integer) undone.read("$.teamScore")).isEqualTo(3);
        Res ended = upload(m, f, event(uuid(), 4, "END", "US", null, null));
        assertThat((String) ended.read("$.status")).isEqualTo("FINAL");
        assertThat((Integer) get("/api/teams/" + m.teamId() + "/fixtures?userId=" + m.userId(), m.token()).read("$[0].teamScore")).isEqualTo(3);
    }

    @Test
    void invalidEventsAreRejectedOneByOne() throws Exception {
        Account m = manager();
        Account other = manager();
        long f = fixture(m, "Thunder");
        long mine = rosterPlayer(m, "Amani Otieno", 7);
        long theirs = rosterPlayer(other, "Someone Else", 9);

        Res r = upload(m, f,
                event("bad-type", 1, "DUNK", "US", mine, null),
                event("other-team", 2, "FG2_MADE", "US", theirs, null),
                event("jersey-100", 3, "FG2_MADE", "OPP", 100L, null),
                event("orphan-assist", 4, "ASSIST", "US", mine, null),
                event("good", 5, "FG2_MADE", "US", mine, null));
        List<String> accepted = r.read("$.accepted");
        List<String> rejected = r.read("$.rejected[*].clientId");
        assertThat(accepted).containsExactly("good");
        assertThat(rejected).containsExactlyInAnyOrder("bad-type", "other-team", "jersey-100", "orphan-assist");
    }

    @Test
    void allFourFoulTypesAreAccepted() throws Exception {
        Account m = manager();
        long f = fixture(m, "Thunder");
        long a = rosterPlayer(m, "Amani Otieno", 7);
        Res r = upload(m, f,
                event(uuid(), 1, "FOUL", "US", a, null),
                event(uuid(), 2, "FOUL_T", "US", a, null),
                event(uuid(), 3, "FOUL_U", "OPP", 12L, null),
                event(uuid(), 4, "FOUL_D", "OPP", 12L, null));
        List<Object> rejected = r.read("$.rejected");
        assertThat(rejected).isEmpty();
    }

    @Test
    void onlyTheManagerRecordsAndOutsidersCannotFollow() throws Exception {
        Account m = manager();
        Account p = join(m, "PLAYER");
        Account outsider = manager();
        long f = fixture(m, "Thunder");
        long a = rosterPlayer(m, "Amani Otieno", 7);
        Res r = send(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/fixtures/" + f + "/events"), p.token(),
                "{\"userId\":" + p.userId() + ",\"events\":[" + event(uuid(), 1, "FG2_MADE", "US", a, null) + "]}");
        assertThat(r.status()).isEqualTo(403);
        assertThat(get("/api/fixtures/" + f + "/events?userId=" + p.userId(), p.token()).status()).isEqualTo(200);
        assertThat(get("/api/fixtures/" + f + "/events?userId=" + outsider.userId(), outsider.token()).status()).isEqualTo(403);
    }

    @Test
    void lineUpsNeedUniqueJerseysAndAtMostFiveStarters() throws Exception {
        Account m = manager();
        long f = fixture(m, "Thunder");
        long[] ids = new long[6];
        for (int i = 0; i < 6; i++) ids[i] = rosterPlayer(m, "Player " + i, i + 1);

        String dupJersey = "{\"userId\":%d,\"players\":[{\"rosterPlayerId\":%d,\"jersey\":4,\"starter\":true},{\"rosterPlayerId\":%d,\"jersey\":4,\"starter\":true}]}"
                .formatted(m.userId(), ids[0], ids[1]);
        assertThat(put("/api/fixtures/" + f + "/lineup", m.token(), dupJersey).status()).isEqualTo(400);

        StringBuilder six = new StringBuilder();
        for (int i = 0; i < 6; i++) six.append(i == 0 ? "" : ",").append("{\"rosterPlayerId\":%d,\"jersey\":%d,\"starter\":true}".formatted(ids[i], i + 10));
        assertThat(put("/api/fixtures/" + f + "/lineup", m.token(), "{\"userId\":" + m.userId() + ",\"players\":[" + six + "]}").status()).isEqualTo(400);

        String ok = "{\"userId\":%d,\"players\":[{\"rosterPlayerId\":%d,\"jersey\":4,\"starter\":true},{\"rosterPlayerId\":%d,\"jersey\":5,\"starter\":false}]}"
                .formatted(m.userId(), ids[0], ids[1]);
        assertThat(put("/api/fixtures/" + f + "/lineup", m.token(), ok).status()).isEqualTo(200);
    }

    @Test
    void opponentLineUpsAreRememberedForTheNextGameAgainstThem() throws Exception {
        Account m = manager();
        long first = fixture(m, "Kenya Ports");
        long second = fixture(m, "  kenya PORTS ");
        String lineup = "{\"userId\":%d,\"players\":[{\"jersey\":4,\"name\":\"Otieno\",\"starter\":true},{\"jersey\":23,\"name\":null,\"starter\":false}]}".formatted(m.userId());
        assertThat(put("/api/fixtures/" + first + "/opponent-lineup", m.token(), lineup).status()).isEqualTo(200);
        assertThat(put("/api/fixtures/" + first + "/opponent-lineup", m.token(),
                "{\"userId\":%d,\"players\":[{\"jersey\":100,\"starter\":false}]}".formatted(m.userId())).status()).isEqualTo(400);
        List<Integer> remembered = get("/api/fixtures/" + second + "/opponent-lineup?userId=" + m.userId(), m.token()).read("$.remembered[*].jersey");
        assertThat(remembered).contains(4, 23);
    }

    @Test
    void deletingAGameRemovesItsEvents() throws Exception {
        Account m = manager();
        long f = fixture(m, "Thunder");
        long a = rosterPlayer(m, "Amani Otieno", 7);
        upload(m, f, event(uuid(), 1, "FG2_MADE", "US", a, null));
        assertThat(delete("/api/fixtures/" + f + "?userId=" + m.userId(), m.token()).status()).isEqualTo(204);
        assertThat(get("/api/fixtures/" + f + "/events?userId=" + m.userId(), m.token()).status()).isEqualTo(404);
    }

    @Test
    void seasonStatsIncludeOnlyFinishedGames() throws Exception {
        Account m = manager();
        long done = fixture(m, "Thunder");
        long live = fixture(m, "Ulinzi");
        long a = rosterPlayer(m, "Amani Otieno", 7);
        upload(m, done, event(uuid(), 1, "FG2_MADE", "US", a, null), event(uuid(), 2, "END", "US", null, null));
        upload(m, live, event(uuid(), 1, "FG2_MADE", "US", a, null));
        List<Integer> games = get("/api/teams/" + m.teamId() + "/season?userId=" + m.userId(), m.token()).read("$.games[*].fixtureId");
        assertThat(games).hasSize(1);
    }
}
