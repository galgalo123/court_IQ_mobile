package com.courtiq.backend.user;

public final class PhoneNumbers {

    private PhoneNumbers() {
    }

    // Stores every number in international form, digits only: 0712 345 678, +254 712 345 678 and
    // 254712345678 all become 254712345678, and +44 7911 123456 (or 0044 7911 123456) becomes 447911123456.
    // A number starting with a single 0 is read as Kenyan, since most users are in Kenya.
    public static String normalize(String raw) {
        if (raw == null) return null;
        String digits = raw.replaceAll("[^0-9]", "");
        if (digits.startsWith("00")) return digits.substring(2);
        if (digits.length() == 10 && digits.startsWith("0")) return "254" + digits.substring(1);
        if (digits.length() == 9 && (digits.startsWith("7") || digits.startsWith("1")) && !raw.trim().startsWith("+")) return "254" + digits;
        return digits;
    }

    // Kenyan mobile numbers: 254, then 7 or 1, then eight more digits. Other countries: a country code and
    // number of 8 to 15 digits in total (the international maximum), so international players can sign up.
    public static boolean isValid(String normalized) {
        if (normalized == null) return false;
        if (normalized.startsWith("254")) return normalized.matches("^254[17][0-9]{8}$");
        return normalized.matches("^[1-9][0-9]{7,14}$");
    }
}
