package com.courtiq.backend.user;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

// Kenyan phone numbers are written several ways; they must all become the same account.
class PhoneNumbersTests {

    @Test
    void everyCommonFormatBecomesTheSameNumber() {
        assertThat(PhoneNumbers.normalize("0712 345 678")).isEqualTo("254712345678");
        assertThat(PhoneNumbers.normalize("+254712345678")).isEqualTo("254712345678");
        assertThat(PhoneNumbers.normalize("254712345678")).isEqualTo("254712345678");
        assertThat(PhoneNumbers.normalize("0110 671 507")).isEqualTo("254110671507");
        assertThat(PhoneNumbers.normalize("712345678")).isEqualTo("254712345678");
    }

    @Test
    void internationalPlayersCanUseTheirOwnNumbers() {
        assertThat(PhoneNumbers.normalize("+44 7911 123456")).isEqualTo("447911123456");
        assertThat(PhoneNumbers.normalize("0044 7911 123456")).isEqualTo("447911123456");
        assertThat(PhoneNumbers.normalize("+1 (202) 555-0143")).isEqualTo("12025550143");
        assertThat(PhoneNumbers.isValid("447911123456")).isTrue();
        assertThat(PhoneNumbers.isValid("256772123456")).isTrue();
        assertThat(PhoneNumbers.isValid("12025550143")).isTrue();
        assertThat(PhoneNumbers.isValid("1234567")).isFalse();
        assertThat(PhoneNumbers.isValid("0447911123456")).isFalse();
    }

    @Test
    void kenyanNumbersAreCheckedStrictly() {
        assertThat(PhoneNumbers.isValid("254712345678")).isTrue();
        assertThat(PhoneNumbers.isValid("254110671507")).isTrue();
        assertThat(PhoneNumbers.isValid("254212345678")).isFalse();
        assertThat(PhoneNumbers.isValid("25471234567")).isFalse();
        assertThat(PhoneNumbers.isValid(null)).isFalse();
    }
}
