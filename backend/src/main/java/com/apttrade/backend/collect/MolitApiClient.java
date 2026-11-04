package com.apttrade.backend.collect;

import java.net.URI;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

// 국토교통부 실거래가 API에 요청을 보내는 역할
// 주소를 조립해서 요청하고, 돌아온 답(XML)을 그대로 돌려줍니다
@Component
public class MolitApiClient {

    // 아파트 매매 실거래가 상세 자료의 주소
    private static final String SALE_URL =
            "https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev";

    // 아파트 전월세 실거래가 자료의 주소
    private static final String RENT_URL =
            "https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent";

    // 다른 서버에 요청을 보내는 도구
    private final RestClient restClient = RestClient.create();

    // 공공데이터포털에서 받은 인증키. 매매와 전월세 모두 같은 키를 씁니다
    private final String serviceKey;

    // application-secret.properties에 적어 둔 molit.service-key 값을 스프링이 넣어 줍니다
    // 값이 없어도(":" 뒤가 비어 있음) 서버는 켜지게 합니다. 수집을 하지 않는 배포 서버나 테스트에는 이 키가 없기 때문입니다
    // 키가 없는 채로 수집을 부르면 아래 fetch에서 이유를 알려줍니다
    public MolitApiClient(@Value("${molit.service-key:}") String serviceKey) {
        this.serviceKey = serviceKey;
    }

    // 한 구의 한 달 치 매매 거래를 요청합니다
    // lawdCd: 시군구 코드 5자리 (예: 11110), dealYmd: 계약년월 6자리 (예: 202409)
    // pageNo: 몇 번째 페이지인지, numOfRows: 한 번에 받을 건수
    public byte[] fetchSaleXml(String lawdCd, String dealYmd, int pageNo, int numOfRows) {
        return fetch(SALE_URL, lawdCd, dealYmd, pageNo, numOfRows);
    }

    // 한 구의 한 달 치 전월세 거래를 요청합니다
    public byte[] fetchRentXml(String lawdCd, String dealYmd, int pageNo, int numOfRows) {
        return fetch(RENT_URL, lawdCd, dealYmd, pageNo, numOfRows);
    }

    // 매매와 전월세는 주소만 다르고 요청하는 방식이 같아서, 공통 부분을 여기에 모았습니다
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

        // URI.create로 감싸면 주소를 다시 변환하지 않고 적힌 그대로 보냅니다
        // 인증키는 이미 변환된(Encoding) 상태라서, 한 번 더 변환되면 키가 망가집니다
        return restClient.get()
                .uri(URI.create(url))
                .retrieve()
                .body(byte[].class);
    }
}