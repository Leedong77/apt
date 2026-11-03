package com.apttrade.backend.collect;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;

import org.springframework.stereotype.Component;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

// 국토교통부가 준 XML에서 거래 정보를 꺼내는 역할
@Component
public class MolitXmlParser {

    // 매매 자료 XML을 읽어서 거래 목록으로 바꿉니다
    public SalePage parseSales(byte[] xml) {
        Element root = readXml(xml);
        checkResult(root);

        // <item> 하나가 거래 한 건입니다
        List<SaleItem> items = new ArrayList<>();
        NodeList nodes = root.getElementsByTagName("item");
        for (int i = 0; i < nodes.getLength(); i++) {
            items.add(toSaleItem((Element) nodes.item(i)));
        }

        return new SalePage(totalCount(root), items);
    }

    // 전월세 자료 XML을 읽어서 거래 목록으로 바꿉니다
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

    // 매매 <item> 하나를 SaleItem 하나로 바꿉니다
    private SaleItem toSaleItem(Element item) {
        // 해제 여부: 해제된 거래는 cdealType에 "O"가 들어 있습니다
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
                new BigDecimal(text(item, "excluUseAr")),
                toInteger(text(item, "floor")),
                text(item, "aptDong"),
                text(item, "dealingGbn"),
                canceled,
                toShortDate(text(item, "cdealDay")));
    }

    // 전월세 <item> 하나를 RentItem 하나로 바꿉니다
    private RentItem toRentItem(Element item) {
        // 보증금과 월세는 비어 있으면 0으로 봅니다
        Integer deposit = toAmount(text(item, "deposit"));
        Integer monthlyRent = toAmount(text(item, "monthlyRent"));

        // 갱신요구권: 쓴 계약은 useRRRight에 "사용"이 들어 있습니다
        boolean useRenewalRight = "사용".equals(text(item, "useRRRight"));

        return new RentItem(
                text(item, "sggCd"),
                text(item, "umdNm"),
                text(item, "jibun"),
                text(item, "aptNm"),
                toInteger(text(item, "buildYear")),
                text(item, "aptSeq"),
                text(item, "roadnm"),  // 전월세 자료는 꼬리표가 전부 소문자입니다
                toDealDate(item),
                deposit == null ? 0 : deposit,
                monthlyRent == null ? 0 : monthlyRent,
                new BigDecimal(text(item, "excluUseAr")),
                toInteger(text(item, "floor")),
                text(item, "contractType"),
                text(item, "contractTerm"),
                useRenewalRight,
                toAmount(text(item, "preDeposit")),
                toAmount(text(item, "preMonthlyRent")));
    }

    // 정상 답인지 확인합니다. 정상이면 결과 코드가 "000"처럼 00으로 시작합니다
    private void checkResult(Element root) {
        String resultCode = text(root, "resultCode");
        if (resultCode == null || !resultCode.startsWith("00")) {
            throw new IllegalStateException(
                    "국토교통부 API가 오류를 돌려줬습니다. 코드: " + resultCode + ", 내용: " + text(root, "resultMsg"));
        }
    }

    // 조건에 맞는 전체 건수를 꺼냅니다
    private int totalCount(Element root) {
        String value = text(root, "totalCount");
        return value == null ? 0 : Integer.parseInt(value);
    }

    // 글자로 된 XML을 읽을 수 있는 구조로 바꿉니다
    private Element readXml(byte[] xml) {
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            // XML 안에 외부 파일을 끌어오는 내용이 숨어 있어도 무시하도록 막습니다 (보안 설정)
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);

            DocumentBuilder builder = factory.newDocumentBuilder();
            Document document = builder.parse(new ByteArrayInputStream(xml));
            return document.getDocumentElement();
        } catch (Exception e) {
            throw new IllegalStateException("국토교통부 API의 답을 읽지 못했습니다.", e);
        }
    }

    // 꼬리표(tag) 이름으로 값을 꺼냅니다. 없거나 공백뿐이면 null을 돌려줍니다
    // 값이 없는 칸은 공백 한 칸(" ")으로 오기 때문에, 앞뒤 공백을 지운 뒤 비었는지 봅니다
    private String text(Element parent, String tag) {
        NodeList list = parent.getElementsByTagName(tag);
        if (list.getLength() == 0) {
            return null;
        }
        String value = list.item(0).getTextContent().trim();
        return value.isEmpty() ? null : value;
    }

    // 계약일: 연, 월, 일이 따로 오므로 하나의 날짜로 합칩니다
    private LocalDate toDealDate(Element item) {
        return LocalDate.of(
                Integer.parseInt(text(item, "dealYear")),
                Integer.parseInt(text(item, "dealMonth")),
                Integer.parseInt(text(item, "dealDay")));
    }

    // 글자를 숫자로 바꿉니다. 비어 있으면 null
    private Integer toInteger(String value) {
        return value == null ? null : Integer.valueOf(value);
    }

    // "75,000"처럼 쉼표가 든 금액을 숫자로 바꿉니다. 비어 있으면 null
    private Integer toAmount(String value) {
        return value == null ? null : Integer.valueOf(value.replace(",", ""));
    }

    // "24.11.13" 같은 두 자리 연도 날짜를 2024-11-13으로 바꿉니다. 비어 있으면 null
    private LocalDate toShortDate(String value) {
        if (value == null) {
            return null;
        }
        String[] parts = value.split("\\.");
        return LocalDate.of(
                2000 + Integer.parseInt(parts[0]),
                Integer.parseInt(parts[1]),
                Integer.parseInt(parts[2]));
    }
}