package com.apttrade.backend.geocode;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

// 카카오에게 주소의 좌표를 물어보는 역할
@Component
public class KakaoGeocoder {

    // 카카오 주소 검색의 주소. {query} 자리에 찾을 주소가 들어갑니다
    private static final String ADDRESS_URL = "https://dapi.kakao.com/v2/local/search/address.json?query={query}";

    private final RestClient restClient = RestClient.create();

    // 카카오 REST API 키
    private final String restKey;

    // application-secret.properties에 적어 둔 kakao.rest-key 값을 스프링이 넣어 줍니다
    // 값이 없어도 서버는 켜지게 합니다. 좌표 구하기를 부를 때 키가 없으면 그때 이유를 알려줍니다
    public KakaoGeocoder(@Value("${kakao.rest-key:}") String restKey) {
        this.restKey = restKey;
    }

    // 주소의 좌표를 찾습니다. 못 찾으면 null을 돌려줍니다
    public Coord find(String address) {
        if (restKey.isBlank()) {
            throw new IllegalStateException(
                    "카카오 REST API 키(kakao.rest-key)가 없습니다. backend/application-secret.properties를 확인하세요.");
        }

        AddressResponse response;
        try {
            response = restClient.get()
                    .uri(ADDRESS_URL, address)  // 한글 주소를 주소창에 넣을 수 있는 모양으로 알아서 바꿔 줍니다
                    .header("Authorization", "KakaoAK " + restKey)  // 카카오가 정한 키 전달 방식입니다
                    .retrieve()
                    .body(AddressResponse.class);
        } catch (RestClientResponseException e) {
            // 키가 틀렸거나 권한이 없으면 여기로 옵니다. 카카오가 준 이유를 그대로 보여줍니다
            throw new IllegalStateException(
                    "카카오 API가 오류를 돌려줬습니다. (" + e.getStatusCode() + ") " + e.getResponseBodyAsString(), e);
        }

        // 결과가 없으면 못 찾은 것입니다
        if (response == null || response.documents() == null || response.documents().isEmpty()) {
            return null;
        }

        // 여러 개가 나오면 첫 번째 것을 씁니다. 카카오는 x에 경도, y에 위도를 담아 줍니다
        Document first = response.documents().get(0);
        return new Coord(new BigDecimal(first.y()), new BigDecimal(first.x()));
    }

    // 좌표 한 쌍
    public record Coord(BigDecimal lat, BigDecimal lng) {
    }

    // 카카오가 주는 답의 모양. 필요한 칸만 적으면 나머지는 무시됩니다
    public record AddressResponse(List<Document> documents) {
    }

    // 찾은 주소 하나. x는 경도, y는 위도입니다
    public record Document(String x, String y) {
    }
}