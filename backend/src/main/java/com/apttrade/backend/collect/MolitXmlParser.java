package com.apttrade.backend.collect;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;

import org.springframework.stereotype.Component;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

@Component
public class MolitXmlParser {

    public SalePage parseSales(byte[] xml) {
        Element root = readXml(xml);
        checkResult(root);

        List<SaleItem> items = new ArrayList<>();
        NodeList nodes = root.getElementsByTagName("item");
        for (int i = 0; i < nodes.getLength(); i++) {
            items.add(toSaleItem((Element) nodes.item(i)));
        }

        return new SalePage(totalCount(root), items);
    }

    public RentPage parseRents(byte[] xml) {
        Element root = readXml(xml);
        checkResult(root);

        List<RentItem> items = new ArrayList<>();
        NodeList nodes = root.getElementsByTagName("item");
        for (int i = 0; i < nodes.getLength(); i++) {
            items.add(toRentItem((Element) nodes.item(i)));
        }

        return new RentPage(totalCount(root), items);
    }

    private SaleItem toSaleItem(Element item) {
        // 해제된 거래는 cdealType이 "O"입니다
        boolean canceled = "O".equals(text(item, "cdealType"));

        return new SaleItem(
                text(item, "sggCd"),
                text(item, "umdNm"),
                text(item, "jibun"),
                text(item, "aptNm"),
                toInteger(text(item, "buildYear")),
                text(item, "aptSeq"),
                text(item, "roadNm"),
                toDealDate(item),
                toAmount(text(item, "dealAmount")),
                toDecimal(text(item, "excluUseAr")),
                toInteger(text(item, "floor")),
                text(item, "aptDong"),
                text(item, "dealingGbn"),
                canceled,
                toShortDate(text(item, "cdealDay")));
    }

    private RentItem toRentItem(Element item) {
        // 보증금과 월세는 비어 있으면 0으로 봅니다
        Integer deposit = toAmount(text(item, "deposit"));
        Integer monthlyRent = toAmount(text(item, "monthlyRent"));

        // 갱신요구권을 사용한 계약은 useRRRight가 "사용"입니다
        boolean useRenewalRight = "사용".equals(text(item, "useRRRight"));

        return new RentItem(
                text(item, "sggCd"),
                text(item, "umdNm"),
                text(item, "jibun"),
                text(item, "aptNm"),
                toInteger(text(item, "buildYear")),
                text(item, "aptSeq"),
                text(item, "roadnm"),  // 전월세 응답은 태그가 전부 소문자입니다
                toDealDate(item),
                deposit == null ? 0 : deposit,
                monthlyRent == null ? 0 : monthlyRent,
                toDecimal(text(item, "excluUseAr")),
                toInteger(text(item, "floor")),
                text(item, "contractType"),
                text(item, "contractTerm"),
                useRenewalRight,
                toAmount(text(item, "preDeposit")),
                toAmount(text(item, "preMonthlyRent")));
    }

    // 정상 응답은 resultCode가 "000"처럼 00으로 시작합니다
    private void checkResult(Element root) {
        String resultCode = text(root, "resultCode");
        if (resultCode == null || !resultCode.startsWith("00")) {
            throw new IllegalStateException(
                    "국토교통부 API가 오류를 돌려줬습니다. 코드: " + resultCode + ", 내용: " + text(root, "resultMsg"));
        }
    }

    private int totalCount(Element root) {
        String value = text(root, "totalCount");
        return value == null ? 0 : Integer.parseInt(value);
    }

    private Element readXml(byte[] xml) {
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            // XXE 방지: DOCTYPE 선언을 금지해서 외부 엔티티를 읽지 못하게 합니다
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);

            DocumentBuilder builder = factory.newDocumentBuilder();
            Document document = builder.parse(new ByteArrayInputStream(xml));
            return document.getDocumentElement();
        } catch (Exception e) {
            throw new IllegalStateException("국토교통부 API의 답을 읽지 못했습니다.", e);
        }
    }

    // 태그가 없거나 값이 공백뿐이면 null을 반환합니다
    // 값이 없는 필드는 공백 한 글자(" ")로 오기 때문에 trim한 뒤 비었는지 봅니다
    private String text(Element parent, String tag) {
        NodeList list = parent.getElementsByTagName(tag);
        if (list.getLength() == 0) {
            return null;
        }
        String value = list.item(0).getTextContent().trim();
        return value.isEmpty() ? null : value;
    }

    // 계약일은 연·월·일이 따로 옵니다
    // 하나라도 비어 있거나 유효하지 않은 날짜(2월 30일 등)면 null을 반환하고, 그 거래는 수집 때 건너뜁니다
    private LocalDate toDealDate(Element item) {
        Integer year = toInteger(text(item, "dealYear"));
        Integer month = toInteger(text(item, "dealMonth"));
        Integer day = toInteger(text(item, "dealDay"));
        if (year == null || month == null || day == null) {
            return null;
        }
        try {
            return LocalDate.of(year, month, day);
        } catch (DateTimeException e) {
            return null;
        }
    }

    // 아래 변환 메서드는 값이 비어 있거나 숫자가 아니면 null을 반환합니다
    // 예외를 던지면 거래 한 건 때문에 그 구의 그 달 전체가 수집되지 않기 때문입니다
    // null 필드 때문에 쓸 수 없는 거래는 CollectService가 건너뛰고 건수를 셉니다

    private Integer toInteger(String value) {
        if (value == null) {
            return null;
        }
        try {
            return Integer.valueOf(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    // "75,000"처럼 쉼표가 든 금액
    private Integer toAmount(String value) {
        return value == null ? null : toInteger(value.replace(",", ""));
    }

    private BigDecimal toDecimal(String value) {
        if (value == null) {
            return null;
        }
        try {
            return new BigDecimal(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    // "24.11.13" 같은 두 자리 연도 날짜 → 2024-11-13
    // 해제일은 참고용이라, 형식이 다르면 거래는 그대로 두고 해제일만 비웁니다
    private LocalDate toShortDate(String value) {
        if (value == null) {
            return null;
        }
        String[] parts = value.split("\\.");
        if (parts.length != 3) {
            return null;
        }
        Integer year = toInteger(parts[0]);
        Integer month = toInteger(parts[1]);
        Integer day = toInteger(parts[2]);
        if (year == null || month == null || day == null) {
            return null;
        }
        try {
            return LocalDate.of(2000 + year, month, day);
        } catch (DateTimeException e) {
            return null;
        }
    }
}
