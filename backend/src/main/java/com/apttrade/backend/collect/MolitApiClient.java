package com.apttrade.backend.collect;

import java.net.URI;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

// 국토교통부 실거래가 API 클라이언트. 응답 XML을 파싱하지 않고 그대로 반환합니다
@Component
public class MolitApiClient {

    // 아파트 매매 실거래가 상세 자료 API
    private static final String SALE_URL =
            "https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev";

    // 아파트 전월세 실거래가 자료 API
    private static final String RENT_URL =
            "https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent";

    private final RestClient restClient = RestClient.create();

    // 공공데이터포털 인증키. 매매와 전월세가 같은 키를 씁니다
    private final String serviceKey;

    // 키가 없어도(기본값 빈 문자열) 서버는 기동됩니다. 수집을 하지 않는 배포 서버와 테스트에는 키가 없기 때문입니다
    // 키 없이 수집을 호출하면 fetch에서 예외로 알립니다
    public MolitApiClient(@Value("${molit.service-key:}") String serviceKey) {
        this.serviceKey = serviceKey;
    }

    // lawdCd: 시군구 코드 5자리 (예: 11110), dealYmd: 계약년월 6자리 (예: 202409)
    public byte[] fetchSaleXml(String lawdCd, String dealYmd, int pageNo, int numOfRows) {
        return fetch(SALE_URL, lawdCd, dealYmd, pageNo, numOfRows);
    }

    public byte[] fetchRentXml(String lawdCd, String dealYmd, int pageNo, int numOfRows) {
        return fetch(RENT_URL, lawdCd, dealYmd, pageNo, numOfRows);
    }

    private byte[] fetch(String baseUrl, String lawdCd, String dealYmd, int pageNo, int numOfRows) {
        if (serviceKey.isBlank()) {
            throw new IllegalStateException(
                    "국토교통부 인증키(molit.service-key)가 없습니다. backend/application-secret.properties를 확인하세요.");
        }

        String url = baseUrl
                + "?serviceKey=" + serviceKey
                + "&LAWD_CD=" + lawdCd
                + "&DEAL_YMD=" + dealYmd
                + "&pageNo=" + pageNo
                + "&numOfRows=" + numOfRows;

        // 인증키가 이미 URL 인코딩된 값이라, URI.create로 감싸 이중 인코딩을 막습니다
        return restClient.get()
                .uri(URI.create(url))
                .retrieve()
                .body(byte[].class);
    }
}