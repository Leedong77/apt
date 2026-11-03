package com.apttrade.backend.market;

import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

// 시장 동향에 쓸 숫자들을 DB에서 꺼내는 창구
// 실제 SQL은 resources/mapper/MarketMapper.xml에 적혀 있습니다
@Mapper
public interface MarketMapper {

    // 지역 이름을 꺼냅니다. 없는 코드면 null
    String findRegionName(@Param("sggCd") String sggCd);

    // fromYm부터 달마다 매매 건수를 셉니다 (해제된 거래 제외). 거래가 없는 달은 빠집니다
    List<MonthCount> countSalesByMonth(@Param("sggCd") String sggCd, @Param("fromYm") String fromYm);

    // fromYm부터 신고가 건수를 셉니다
    long countNewHighs(@Param("sggCd") String sggCd, @Param("fromYm") String fromYm);

    // fromYm부터의 신고가 거래를 최신순으로, 직전 최고가와 함께 꺼냅니다
    List<NewHighRow> findRecentNewHighs(@Param("sggCd") String sggCd,
                                        @Param("fromYm") String fromYm,
                                        @Param("limit") int limit);

    // fromYm부터의 거래로 전세가율이 높은 단지·평형을 꺼냅니다
    List<JeonseRatioRow> findHighJeonseRatios(@Param("sggCd") String sggCd,
                                              @Param("fromYm") String fromYm,
                                              @Param("limit") int limit);
}