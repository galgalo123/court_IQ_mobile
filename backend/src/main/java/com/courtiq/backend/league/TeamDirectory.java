package com.courtiq.backend.league;

import java.util.List;
import java.util.Locale;

// Known Kenyan clubs and the leagues they play in, so a manager can tap their team at sign-up instead of
// typing everything. Kept on the server so it can be corrected (for example after promotions and
// relegations) without releasing a new version of the app. Teams that aren't listed can still sign up.
//
// Sources, checked 3 Dec 2026: afrobasket.com Kenya Premier League standings for 2025 and 2026 (men and
// women), Citizen Digital "KBF postpones basketball league tip off, again" (6 Feb 2026) for the 2026
// relegations and Division One fixtures, and The Online Kenyan (7 Sep 2025) for the 2024-25 Division One
// finals. No source yet confirms promotions and relegations for 2027; those teams carry a note.
public final class TeamDirectory {

    private TeamDirectory() {}

    public record Entry(String id, String name, String gender, List<String> leagueIds, String city, String note) {}

    private static final String BOTTOM_2026 = "Finished in the bottom two of the 2026 Premier League; check its league for 2027";
    private static final String CHECK_KUSA = "University team; check it plays in KUSA this season";

    public static final List<Entry> TEAMS = List.of(
            // ---- Men: KBF Premier League (2026 season) ----
            men("nairobi-city-thunder", "Nairobi City Thunder", List.of("kbf-premier-men"), "Nairobi", null),
            men("kpa-men", "Kenya Ports Authority (KPA)", List.of("kbf-premier-men"), "Mombasa", null),
            men("equity-dumas", "Equity Dumas", List.of("kbf-premier-men"), "Nairobi", null),
            men("stanbic-shields", "Stanbic Shields", List.of("kbf-premier-men"), "Nairobi", null),
            men("ulinzi-warriors", "Ulinzi Warriors", List.of("kbf-premier-men"), "Nairobi", null),
            men("umoja", "Umoja", List.of("kbf-premier-men"), null, null),
            men("strathmore-blades", "Strathmore Blades", List.of("kbf-premier-men", "kusa"), "Nairobi", null),
            men("kisumu-lakeside", "Kisumu Lakeside", List.of("kbf-premier-men"), "Kisumu", "Promoted for the 2026 season"),
            men("eldonets-men", "Eldonets", List.of("kbf-premier-men"), "Eldoret", null),
            men("uon-terrorists", "University of Nairobi Terrorists", List.of("kbf-premier-men", "kusa"), "Nairobi", null),
            men("anu-wolfpacks", "ANU Wolfpacks", List.of("kbf-premier-men", "kusa"), "Nairobi", BOTTOM_2026),
            men("moischers", "Moischers", List.of("kbf-premier-men"), null, BOTTOM_2026 + ". Promoted for the 2026 season"),

            // ---- Men: KBF Division One (teams named in 2025-26 reports; the full list isn't published) ----
            men("usiu-tigers", "USIU Tigers", List.of("kbf-div1-men", "kusa"), "Nairobi", "Relegated from the Premier League after 2025"),
            men("nbk-phoenix", "NBK Phoenix", List.of("kbf-div1-men"), "Nairobi", "Relegated from the Premier League after 2025"),
            men("zetech-titans", "Zetech Titans", List.of("kbf-div1-men", "kusa"), "Nairobi", null),
            men("clique-mamba", "Clique Mamba", List.of("kbf-div1-men"), null, null),
            men("snipers", "Snipers Basketball Club", List.of("kbf-div1-men"), null, "2024-25 Division One finalist"),

            // ---- Men: university teams in KUSA only ----
            men("kenyatta-university-men", "Kenyatta University", List.of("kusa"), "Nairobi", CHECK_KUSA),
            men("cuea-men", "Catholic University of Eastern Africa (CUEA)", List.of("kusa"), "Nairobi", CHECK_KUSA),

            // ---- Women: KBF Premier League (2026 season) ----
            women("kpa-women", "Kenya Ports Authority (KPA)", List.of("kbf-premier-women"), "Mombasa", "2025 champions"),
            women("equity-hawks", "Equity Hawks", List.of("kbf-premier-women"), "Nairobi", null),
            women("stanbic-aces", "Stanbic Aces", List.of("kbf-premier-women"), "Nairobi", null),
            women("th3-swish", "Th3 Swish", List.of("kbf-premier-women"), null, null),
            women("strathmore-swords", "Strathmore Swords", List.of("kbf-premier-women", "kusa"), "Nairobi", null),
            women("zetech-sparks", "Zetech University Sparks", List.of("kbf-premier-women", "kusa"), "Nairobi", null),
            women("eldonets-women", "Eldonets", List.of("kbf-premier-women"), "Eldoret", null),
            women("usiu-women", "USIU", List.of("kbf-premier-women", "kusa"), "Nairobi", null),
            women("uon-dynamites", "UoN Dynamites", List.of("kbf-premier-women", "kusa"), "Nairobi", null),
            women("safe-spaces", "Safe Spaces", List.of("kbf-premier-women"), null, null),
            women("dream-girls", "Dream Girls", List.of("kbf-premier-women"), null, BOTTOM_2026 + ". Promoted for the 2026 season"),
            women("lady-titans", "Lady Titans", List.of("kbf-premier-women"), null, BOTTOM_2026 + ". Promoted for the 2026 season"),

            // ---- Women: KBF Division One (teams named in 2025-26 reports) ----
            women("anu-panthers", "ANU Panthers", List.of("kbf-div1-women", "kusa"), "Nairobi", "Relegated from the Premier League after 2025"),
            women("sprite-storms", "Sprite Storms", List.of("kbf-div1-women"), null, "Relegated from the Premier League after 2025"),
            women("foot-prints", "Foot Prints", List.of("kbf-div1-women"), null, null),
            women("zetech-development", "Zetech University Development", List.of("kbf-div1-women"), "Nairobi", "2024-25 Division One finalist"),

            // ---- Women: university teams in KUSA only ----
            women("kenyatta-university-women", "Kenyatta University", List.of("kusa"), "Nairobi", CHECK_KUSA)
    );

    private static Entry men(String id, String name, List<String> leagues, String city, String note) {
        return new Entry(id, name, "men", leagues, city, note);
    }

    private static Entry women(String id, String name, List<String> leagues, String city, String note) {
        return new Entry(id, name, "women", leagues, city, note);
    }

    // For matching a registered team to a listed one: case, spacing and punctuation don't matter.
    public static String key(String name) {
        return name == null ? "" : name.toLowerCase(Locale.ROOT).replaceAll("\\(.*?\\)", "").replaceAll("[^a-z0-9]", "");
    }
}
