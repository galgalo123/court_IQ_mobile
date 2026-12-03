package com.courtiq.backend;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

// Shared helpers for the API tests. Every test makes its own team and accounts through the real sign-up
// endpoints (against an in-memory database), so tests don't depend on each other or on existing data.
@SpringBootTest
@AutoConfigureMockMvc
public abstract class ApiTestSupport {

    protected static final String PASSWORD = "password123";
    private static final AtomicInteger NEXT = new AtomicInteger(10_000_000);

    @Autowired
    protected MockMvc mvc;

    // A signed-in account. code is the team code (only filled in for managers).
    public record Account(long userId, String token, long teamId, String code, String phone) {}

    // A response with its status and body, for short assertions.
    public record Res(int status, String body) {
        public <T> T read(String path) { return JsonPath.read(body, path); }
        public long id(String path) { return ((Number) JsonPath.read(body, path)).longValue(); }
    }

    protected static String phone() {
        return "07" + NEXT.incrementAndGet();
    }

    protected static String uuid() {
        return UUID.randomUUID().toString();
    }

    protected Account manager() throws Exception {
        String phone = phone();
        Res r = send(MockMvcRequestBuilders.post("/api/onboarding/manager"), null, """
                {"name":"Test Manager","email":"m%s@example.com","phone":"%s","password":"%s","teamName":"Test Tigers",
                 "gender":"men","leagueIds":["kbf-premier-men","kusa"],"country":"Kenya","city":"Nairobi","homeVenue":"Gym"}
                """.formatted(phone, phone, PASSWORD));
        if (r.status() != 201) throw new IllegalStateException(r.body());
        return new Account(r.id("$.userId"), r.read("$.token"), r.id("$.team.id"), r.read("$.code"), phone);
    }

    // Joins the manager's team. Players also send their playing details.
    protected Account join(Account manager, String role) throws Exception {
        String phone = phone();
        String player = role.equals("PLAYER") ? ",\"gender\":\"men\",\"position\":\"CENTRE\",\"heightInches\":80" : "";
        Res r = send(MockMvcRequestBuilders.post("/api/onboarding/join"), null, """
                {"code":"%s","name":"Test %s","email":"j%s@example.com","phone":"%s","password":"%s","role":"%s"%s}
                """.formatted(manager.code(), role, phone, phone, PASSWORD, role, player));
        if (r.status() != 201) throw new IllegalStateException(r.body());
        return new Account(r.id("$.userId"), r.read("$.token"), manager.teamId(), null, phone);
    }

    protected void approve(Account manager, Account staff) throws Exception {
        Res r = send(MockMvcRequestBuilders.post("/api/teams/" + manager.teamId() + "/members/" + staff.userId() + "/approve"), manager.token(), null);
        if (r.status() != 200) throw new IllegalStateException(r.body());
    }

    protected long fixture(Account manager, String opponent) throws Exception {
        Res r = send(MockMvcRequestBuilders.post("/api/teams/" + manager.teamId() + "/fixtures"), manager.token(), """
                {"userId":%d,"leagueId":"kbf-premier-men","opponent":"%s","location":"Gym","homeAway":"HOME","startsAt":"%s"}
                """.formatted(manager.userId(), opponent, Instant.now().plusSeconds(3600)));
        if (r.status() != 201) throw new IllegalStateException(r.body());
        return r.id("$.id");
    }

    protected long rosterPlayer(Account manager, String name, int jersey) throws Exception {
        Res r = send(MockMvcRequestBuilders.post("/api/teams/" + manager.teamId() + "/roster"), manager.token(), """
                {"userId":%d,"name":"%s","position":"POINT_GUARD","jersey":%d}
                """.formatted(manager.userId(), name, jersey));
        if (r.status() != 201 && r.status() != 200) throw new IllegalStateException(r.body());
        return r.id("$.id");
    }

    // One event as the phone sends it.
    protected static String event(String clientId, int seq, String type, String team, Long playerId, String ref) {
        return """
                {"clientId":"%s","seq":%d,"type":"%s","team":"%s","playerId":%s,"otherPlayerId":null,"refClientId":%s,
                 "period":1,"clockSeconds":500,"recordedAt":"%s"}
                """.formatted(clientId, seq, type, team, playerId, ref == null ? "null" : "\"" + ref + "\"", Instant.now());
    }

    protected Res upload(Account manager, long fixtureId, String... events) throws Exception {
        return send(MockMvcRequestBuilders.post("/api/fixtures/" + fixtureId + "/events"), manager.token(),
                "{\"userId\":" + manager.userId() + ",\"events\":[" + String.join(",", events) + "]}");
    }

    protected Res get(String path, String token) throws Exception {
        return send(MockMvcRequestBuilders.get(path), token, null);
    }

    protected Res post(String path, String token, String json) throws Exception {
        return send(MockMvcRequestBuilders.post(path), token, json);
    }

    protected Res put(String path, String token, String json) throws Exception {
        return send(MockMvcRequestBuilders.put(path), token, json);
    }

    protected Res delete(String path, String token) throws Exception {
        return send(MockMvcRequestBuilders.delete(path), token, null);
    }

    protected Res send(AbstractMockHttpServletRequestBuilder<?> request, String token, String json) throws Exception {
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (json != null) request.contentType(MediaType.APPLICATION_JSON).content(json);
        MockHttpServletResponse response = mvc.perform(request).andReturn().getResponse();
        return new Res(response.getStatus(), response.getContentAsString());
    }
}
