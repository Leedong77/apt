package com.apttrade.backend.geocode;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class KakaoGeocoder {
    private static final Pattern LOT = Pattern.compile("산?\\d+(-\\d+)?");
    private static final Pattern FULL_ROAD = Pattern.compile(".+ \\d+(-\\d+)?");
    private final RestClient client;
    private final boolean configured;

    public KakaoGeocoder(@Value("${kakao.rest-key:}") String restKey) {
        configured = !restKey.isBlank();
        client = RestClient.builder().baseUrl("https://dapi.kakao.com/v2/local/search/")
                .defaultHeader("Authorization", "KakaoAK " + restKey).build();
    }

    private Search search(String type, String query) {
        var docs = new ArrayList<Document>();
        for (int page = 1; page <= 3; page++) {
            var response = client.get().uri(type + ".json?query={query}&page={page}&size=15", query, page)
                    .retrieve().body(Response.class);
            if (response == null || response.documents() == null || response.meta() == null) {
                throw new IllegalStateException("카카오 검색 응답 누락");
            }
            docs.addAll(response.documents());
            if (response.meta().is_end()) {
                // 검색 결과가 잘린 경우에는 유일성을 확인할 수 없습니다.
                return new Search(docs, response.meta().total_count() == docs.size());
            }
        }
        return new Search(docs, false);
    }

    public Coord find(GeocodeTarget target) {
        if (!configured) throw new IllegalStateException("카카오 REST API 키(kakao.rest-key)가 없습니다.");
        var match = new Match(target);
        if (LOT.matcher(clean(target.jibun())).matches()) {
            String lot = match.neighborhood + clean(target.jibun());
            var docs = search("address", lot).completeDocs();
            if (docs.size() == 1 && lot.equals(docs.getFirst().address_name())) {
                return docs.getFirst().coord();
            }
        }
        if (FULL_ROAD.matcher(match.road).matches()) {
            var docs = search("address", match.area + match.road).completeDocs();
            if (!docs.isEmpty()) {
                if (docs.size() != 1) return null;
                var doc = docs.getFirst();
                if (doc.road_address() == null || !match.sameRoad(doc.road_address().address_name())) return null;
                // 명시된 건물명이 다르면 다른 단지일 수 있어 키워드로 덮어쓰지 않습니다.
                if (!clean(doc.road_address().building_name()).isEmpty()) {
                    return match.building(doc);
                }
            }
        }
        if (match.name.length() < 4 || match.road.isEmpty()) return null;
        var results = search("keyword", match.neighborhood + target.aptNm());
        Document candidate = match.uniquePlace(results.docs());
        if (candidate == null) return null;
        if (results.complete()) return candidate.coord();

        // 키워드 검색 한도를 넘으면 건물번호까지 다시 검색하여 건물명을 교차 확인합니다.
        String address = candidate.road_address_name();
        var verified = search("address", address).completeDocs();
        if (verified.size() != 1) return null;
        var road = verified.getFirst().road_address();
        if (road == null || !address.equals(road.address_name())
                || !match.name.equals(normalize(road.building_name()))) return null;
        return candidate.coord();
    }

    static class Match {
        final String area, neighborhood, road, name, town;

        Match(GeocodeTarget t) {
            area = t.sidoNm() + " " + t.sggNm() + " ";
            neighborhood = area + t.umdNm() + " ";
            road = clean(t.roadNm());
            name = normalize(t.aptNm());
            String first = t.umdNm().split(" ")[0];
            town = first.endsWith("읍") || first.endsWith("면") ? first + " " : "";
        }

        boolean sameRoad(String address) {
            return (area + road).equals(address) || (area + town + road).equals(address);
        }

        Coord building(Document doc) {
            Road r = doc.road_address();
            return r != null && sameRoad(r.address_name()) && !name.isEmpty()
                    && name.equals(normalize(r.building_name())) ? doc.coord() : null;
        }

        Document uniquePlace(List<Document> docs) {
            var matches = docs.stream()
                    .filter(d -> clean(d.category_name()).endsWith("> 아파트"))
                    .filter(d -> name.length() >= 4 && name.equals(normalize(d.place_name())))
                    .filter(d -> clean(d.address_name()).startsWith(neighborhood))
                    .filter(d -> {
                        String address = clean(d.road_address_name());
                        if (FULL_ROAD.matcher(road).matches()) return sameRoad(address);
                        return !road.isEmpty() && FULL_ROAD.matcher(address).matches()
                                && sameRoad(address.substring(0, address.lastIndexOf(' ')));
                    }).toList();
            return matches.size() == 1 ? matches.getFirst() : null;
        }
    }

    private static String clean(String s) {
        return s == null ? "" : s.strip().replaceAll("\\s+", " ");
    }

    private static String normalize(String s) {
        return clean(s).toLowerCase(Locale.ROOT).replaceAll("[ -]", "").replaceFirst("아파트$", "");
    }

    public record Coord(BigDecimal lat, BigDecimal lng) {}
    private record Search(List<Document> docs, boolean complete) {
        List<Document> completeDocs() {
            return complete ? docs : List.of();
        }
    }
    record Meta(boolean is_end, int total_count) {}
    record Response(List<Document> documents, Meta meta) {}
    record Road(String address_name, String building_name) {}
    record Document(String x, String y, String address_name, Road road_address,
                    String place_name, String category_name, String road_address_name) {
        Coord coord() {
            var lat = new BigDecimal(y);
            var lng = new BigDecimal(x);
            if (lat.doubleValue() < 36 || lat.doubleValue() > 39
                    || lng.doubleValue() < 124 || lng.doubleValue() > 129) return null;
            return new Coord(lat, lng);
        }
    }
}
