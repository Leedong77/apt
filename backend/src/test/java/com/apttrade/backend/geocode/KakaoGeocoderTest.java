package com.apttrade.backend.geocode;

import com.apttrade.backend.geocode.KakaoGeocoder.Document;
import com.apttrade.backend.geocode.KakaoGeocoder.Match;
import com.apttrade.backend.geocode.KakaoGeocoder.Road;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class KakaoGeocoderTest {
    private Match match(String road) {
        return new Match(new GeocodeTarget(1, "경기", "김포시", "고촌읍 향산리",
                "가-", "예시마을2단지", road));
    }

    private Document building(String road, String name) {
        return new Document("126.7", "37.6", null, new Road(road, name), null, null, null);
    }

    @Test
    void buildingRequiresNameAndExactNumber() {
        var m = match("상미로 12");
        assertNotNull(m.building(building("경기 김포시 고촌읍 상미로 12", "예시마을 2단지아파트")));
        assertNull(m.building(building("경기 김포시 고촌읍 상미로 12", "예시마을1단지")));
        assertNull(m.building(building("경기 김포시 고촌읍 상미로 12-1", "예시마을2단지")));
    }

    private Document place(String dong, String category) {
        return new Document("126.7", "37.6", "경기 김포시 고촌읍 " + dong + " 123", null,
                "예시마을2단지아파트", "부동산 > " + category, "경기 김포시 고촌읍 상미로 12");
    }

    @Test
    void keywordRequiresUniqueApartmentOnSameRoadAndInSameTown() {
        var m = match("상미로");
        var hit = place("향산리", "아파트");
        assertNotNull(m.uniquePlace(List.of(hit)));
        assertNull(m.uniquePlace(List.of(hit, hit)));
        assertNull(m.uniquePlace(List.of(place("신곡리", "아파트"))));
        assertNull(m.uniquePlace(List.of(place("향산리", "상가"))));
        assertNull(match("상미로 13").uniquePlace(List.of(hit)));
        assertNull(match(null).uniquePlace(List.of(hit)));
    }
}
