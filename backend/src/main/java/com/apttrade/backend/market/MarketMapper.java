package com.apttrade.backend.market;

import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface MarketMapper {

    // 없는 코드면 null
    String findRegionName(@Param("sggCd") String sggCd);

    // fromYm부터의 월별 매매 건수 (해제 거래 제외). 거래가 없는 달은 결과에 없습니다
    List<MonthCount> countSalesByMonth(@Param("sggCd") String sggCd, @Param("fromYm") String fromYm);

    long countNewHighs(@Param("sggCd") String sggCd, @Param("fromYm") String fromYm);

    // 최신순. 직전 최고가를 함께 반환합니다
    List<NewHighRow> findRecentNewHighs(@Param("sggCd") String sggCd,
                                        @Param("fromYm") String fromYm,
                                        @Param("limit") int limit);

    List<JeonseRatioRow> findHighJeonseRatios(@Param("sggCd") String sggCd,
                                              @Param("fromYm") String fromYm,
                                              @Param("limit") int limit);
}