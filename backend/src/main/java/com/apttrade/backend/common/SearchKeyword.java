package com.apttrade.backend.common;

// 단지명 검색어 규칙. 목록 검색과 지도 검색이 같은 규칙을 씁니다
public final class SearchKeyword {

    // 검색은 LIKE '%검색어%'라 인덱스를 못 탑니다. 한 글자 검색은 거의 모든 단지에 걸려서
    // 400만 건 조인·정렬·COUNT가 되므로 받지 않습니다
    public static final int MIN_LENGTH = 2;

    private SearchKeyword() {
    }

    // 비어 있지 않은데 MIN_LENGTH보다 짧으면 true (빈 검색어는 "검색 안 함"이라 허용)
    public static boolean tooShort(String trimmed) {
        return !trimmed.isEmpty() && trimmed.codePointCount(0, trimmed.length()) < MIN_LENGTH;
    }

    // LIKE에서 %와 _는 와일드카드입니다. 사용자가 입력한 문자 그대로 찾도록 이스케이프합니다
    // (MySQL LIKE의 기본 이스케이프 문자는 \). 안 하면 "_" 하나로 전체 단지가 매칭됩니다
    public static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
