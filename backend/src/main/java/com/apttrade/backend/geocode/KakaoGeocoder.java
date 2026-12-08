package com.apttrade.backend.geocode;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Component
public class KakaoGeocoder {

    private static final String ADDRESS_URL = "https://dapi.kakao.com/v2/local/search/address.json?query={query}";

    private final RestClient restClient = RestClient.create();

    private final String restKey;

    // 키가 없어도 서버는 기동됩니다. 좌표 변환을 호출할 때 키가 없으면 예외로 알립니다
    public KakaoGeocoder(@Value("${kakao.rest-key:}") String restKey) {
        this.restKey = restKey;
    }

    // 못 찾으면 null
    public Coord find(String address) {
        if (restKey.isBlank()) {
            throw new IllegalStateException(
                    "카카오 REST API 키(kakao.rest-key)가 없습니다. backend/application-secret.properties를 확인하세요.");
        }

        AddressResponse response;
        try {
            response = restClient.get()
                    .uri(ADDRESS_URL, address)
                    .header("Authorization", "KakaoAK " + restKey)
                    .retrieve()
                    .body(AddressResponse.class);
        } catch (RestClientResponseException e) {
            // 키가 틀렸거나 권한이 없는 경우입니다. 카카오의 오류 응답을 메시지에 그대로 담습니다
            throw new IllegalStateException(
                    "카카오 API가 오류를 돌려줬습니다. (" + e.getStatusCode() + ") " + e.getResponseBodyAsString(), e);
        }

        if (response == null || response.documents() == null || response.documents().isEmpty()) {
            return null;
        }

        // 결과가 여러 개면 첫 번째를 씁니다. 카카오는 x에 경도, y에 위도를 담아 줍니다
        Document first = response.documents().get(0);
        return new Coord(new BigDecimal(first.y()), new BigDecimal(first.x()));
    }

    public record Coord(BigDecimal lat, BigDecimal lng) {
    }

    // 카카오 응답 중 필요한 필드만 선언했습니다
    public record AddressResponse(List<Document> documents) {
    }

    // x는 경도, y는 위도
    public record Document(String x, String y) {
    }
}