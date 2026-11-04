package com.apttrade.backend.collect;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

// 국토교통부 답(XML)에서 거래 정보를 제대로 꺼내는지 확인합니다
// 실제로 받아 본 답의 모양을 그대로 본떠서, 까다로운 경우(쉼표 든 금액, 해제 거래, 빈 칸, 오류 코드)를 시험합니다
class MolitXmlParserTest {

    private final MolitXmlParser parser = new MolitXmlParser();

    // 매매 답: 정상 거래 한 건, 해제된 거래 한 건
    private static final String SALE_XML = """
            <?xml version="1.0" encoding="utf-8"?>
            <response><header><resultCode>000</resultCode><resultMsg>OK</resultMsg></header>
            <body><items>
            <item><aptDong>103</aptDong><aptNm>종로청계힐스테이트</aptNm><aptSeq>11110-2234</aptSeq><buildYear>2009</buildYear><cdealDay> </cdealDay><cdealType> </cdealType><dealAmount>75,000</dealAmount><dealDay>27</dealDay><dealMonth>9</dealMonth><dealYear>2024</dealYear><dealingGbn>중개거래</dealingGbn><excluUseAr>59.9426</excluUseAr><floor>8</floor><jibun>766</jibun><roadNm>숭인동길</roadNm><sggCd>11110</sggCd><umdNm>숭인동</umdNm></item>
            <item><aptDong> </aptDong><aptNm>롯데캐슬로잔</aptNm><aptSeq>11110-2246</aptSeq><buildYear>2009</buildYear><cdealDay>24.11.13</cdealDay><cdealType>O</cdealType><dealAmount>215,000</dealAmount><dealDay>4</dealDay><dealMonth>9</dealMonth><dealYear>2024</dealYear><dealingGbn>직거래</dealingGbn><excluUseAr>200.331</excluUseAr><floor>2</floor><jibun>108</jibun><roadNm>평창문화로</roadNm><sggCd>11110</sggCd><umdNm>평창동</umdNm></item>
            </items><numOfRows>10</numOfRows><pageNo>1</pageNo><totalCount>30</totalCount></body></response>
            """;

    // 전월세 답: 갱신 계약 한 건 (도로명 꼬리표가 소문자 roadnm인 점까지 실제 답과 같게)
    private static final String RENT_XML = """
            <?xml version="1.0" encoding="utf-8"?>
            <response><header><resultCode>000</resultCode><resultMsg>OK</resultMsg></header>
            <body><items>
            <item><aptNm>현대뜨레비앙</aptNm><aptSeq>11110-102</aptSeq><buildYear>2003</buildYear><contractTerm>24.10~26.10</contractTerm><contractType>갱신</contractType><dealDay>9</dealDay><dealMonth>9</dealMonth><dealYear>2024</dealYear><deposit>1,000</deposit><excluUseAr>45.5</excluUseAr><floor>3</floor><jibun>55</jibun><monthlyRent>95</monthlyRent><preDeposit>1,000</preDeposit><preMonthlyRent> </preMonthlyRent><roadnm>돈화문로11가길 59</roadnm><sggCd>11110</sggCd><umdNm>익선동</umdNm><useRRRight>사용</useRRRight></item>
            </items><numOfRows>10</numOfRows><pageNo>1</pageNo><totalCount>1</totalCount></body></response>
            """;

    private byte[] bytes(String text) {
        return text.getBytes(StandardCharsets.UTF_8);
    }

    @Test
    void 금액의_쉼표를_빼고_계약일을_하나로_합친다() {
        SalePage page = parser.parseSales(bytes(SALE_XML));

        assertThat(page.totalCount()).isEqualTo(30);
        assertThat(page.items()).hasSize(2);

        SaleItem first = page.items().get(0);
        assertThat(first.dealAmount()).isEqualTo(75000);
        assertThat(first.dealDate()).isEqualTo(LocalDate.of(2024, 9, 27));
        assertThat(first.excluArea()).isEqualByComparingTo(new BigDecimal("59.9426"));
        assertThat(first.canceled()).isFalse();
        assertThat(first.cancelDate()).isNull();
    }

    @Test
    void 해제된_거래는_해제_표시와_해제일을_읽는다() {
        SaleItem canceled = parser.parseSales(bytes(SALE_XML)).items().get(1);

        assertThat(canceled.canceled()).isTrue();
        assertThat(canceled.cancelDate()).isEqualTo(LocalDate.of(2024, 11, 13));
        assertThat(canceled.dealingType()).isEqualTo("직거래");
    }

    @Test
    void 공백_한_칸으로_온_값은_비어_있는_것으로_본다() {
        SaleItem canceled = parser.parseSales(bytes(SALE_XML)).items().get(1);

        assertThat(canceled.aptDong()).isNull();
    }

    @Test
    void 전월세_답을_읽는다() {
        RentPage page = parser.parseRents(bytes(RENT_XML));
        RentItem item = page.items().get(0);

        assertThat(item.deposit()).isEqualTo(1000);
        assertThat(item.monthlyRent()).isEqualTo(95);
        assertThat(item.contractType()).isEqualTo("갱신");
        assertThat(item.useRenewalRight()).isTrue();
        assertThat(item.preDeposit()).isEqualTo(1000);
        assertThat(item.preMonthlyRent()).isNull();
        assertThat(item.roadNm()).isEqualTo("돈화문로11가길 59");
    }

    @Test
    void 거래가_없는_달은_빈_목록이다() {
        String xml = """
                <?xml version="1.0" encoding="utf-8"?>
                <response><header><resultCode>000</resultCode><resultMsg>OK</resultMsg></header>
                <body><items/><numOfRows>10</numOfRows><pageNo>1</pageNo><totalCount>0</totalCount></body></response>
                """;

        SalePage page = parser.parseSales(bytes(xml));

        assertThat(page.totalCount()).isZero();
        assertThat(page.items()).isEmpty();
    }

    @Test
    void 빈_칸이나_이상한_값이_있어도_다른_거래는_그대로_읽는다() {
        // 첫 거래: 금액과 면적이 비어 있음, 두 번째 거래: 날짜가 말이 안 됨(2월 30일), 해제일 모양이 다름
        // 세 번째 거래: 정상
        String xml = """
                <?xml version="1.0" encoding="utf-8"?>
                <response><header><resultCode>000</resultCode><resultMsg>OK</resultMsg></header>
                <body><items>
                <item><aptNm>가단지</aptNm><dealAmount> </dealAmount><dealDay>1</dealDay><dealMonth>9</dealMonth><dealYear>2024</dealYear><excluUseAr> </excluUseAr><floor> </floor><jibun>1</jibun><sggCd>11110</sggCd><umdNm>숭인동</umdNm></item>
                <item><aptNm>나단지</aptNm><cdealDay>2024-11-13</cdealDay><cdealType>O</cdealType><dealAmount>50,000</dealAmount><dealDay>30</dealDay><dealMonth>2</dealMonth><dealYear>2024</dealYear><excluUseAr>84.9</excluUseAr><floor>3</floor><jibun>2</jibun><sggCd>11110</sggCd><umdNm>숭인동</umdNm></item>
                <item><aptNm>다단지</aptNm><dealAmount>60,000</dealAmount><dealDay>2</dealDay><dealMonth>9</dealMonth><dealYear>2024</dealYear><excluUseAr>59.9</excluUseAr><floor>5</floor><jibun>3</jibun><sggCd>11110</sggCd><umdNm>숭인동</umdNm></item>
                </items><numOfRows>10</numOfRows><pageNo>1</pageNo><totalCount>3</totalCount></body></response>
                """;

        SalePage page = parser.parseSales(bytes(xml));

        // 오류를 던지지 않고 세 건을 모두 돌려줍니다. 쓸 수 없는 칸만 비어 있습니다
        assertThat(page.items()).hasSize(3);

        SaleItem empty = page.items().get(0);
        assertThat(empty.dealAmount()).isNull();
        assertThat(empty.excluArea()).isNull();
        assertThat(empty.floor()).isNull();

        SaleItem badDate = page.items().get(1);
        assertThat(badDate.dealDate()).isNull();
        assertThat(badDate.canceled()).isTrue();
        assertThat(badDate.cancelDate()).isNull();

        SaleItem ok = page.items().get(2);
        assertThat(ok.dealAmount()).isEqualTo(60000);
        assertThat(ok.dealDate()).isEqualTo(LocalDate.of(2024, 9, 2));
    }

    @Test
    void 오류_코드가_오면_예외를_던진다() {
        String xml = """
                <?xml version="1.0" encoding="utf-8"?>
                <response><header><resultCode>99</resultCode><resultMsg>LIMITED NUMBER OF SERVICE REQUESTS EXCEEDS ERROR</resultMsg></header></response>
                """;

        assertThatThrownBy(() -> parser.parseSales(bytes(xml)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("99");
    }
}