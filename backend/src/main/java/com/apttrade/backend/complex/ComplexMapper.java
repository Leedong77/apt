package com.apttrade.backend.complex;

import java.time.LocalDate;
import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import com.apttrade.backend.trade.RentRow;
import com.apttrade.backend.trade.SaleRow;

@Mapper
public interface ComplexMapper {

    // 없으면 null
    ComplexInfo findById(@Param("complexId") long complexId);

    // 최신순
    List<SaleRow> findSales(@Param("complexId") long complexId);

    // 최신순
    List<RentRow> findRents(@Param("complexId") long complexId);

    // 좌표가 없는 단지는 지도에 표시할 수 없어서 제외합니다
    List<ComplexInfo> findInBounds(@Param("swLat") double swLat,
                                   @Param("swLng") double swLng,
                                   @Param("neLat") double neLat,
                                   @Param("neLng") double neLng,
                                   @Param("limit") int limit);

    List<ComplexInfo> findByIds(@Param("ids") List<Long> ids);

    // 시연용 파일을 만들 때 씁니다
    List<ComplexInfo> findBySggCd(@Param("sggCd") String sggCd);

    // 지도를 못 불러왔을 때 씁니다
    List<ComplexInfo> findAny(@Param("limit") int limit);

    // tokens: 검색어를 공백으로 나눈 토큰 (예: "오포 대성" → ["오포", "대성"]). 모든 토큰을 포함해야 매칭됩니다
    // compact: 공백을 뺀 검색어 (예: "오포대성"). 정렬 순위에 씁니다
    List<ComplexInfo> searchByName(@Param("tokens") List<String> tokens,
                                   @Param("compact") String compact,
                                   @Param("limit") int limit);

    // 단지·평형별 최근 매매 한 건씩 (해제 거래 제외)
    List<SaleRow> findLatestSalesByGroup(@Param("ids") List<Long> ids);

    List<RentRow> findLatestJeonse(@Param("ids") List<Long> ids);

    List<RentRow> findLatestMonthly(@Param("ids") List<Long> ids);

    // 단지가 있는 지역과, 지역별 단지 좌표의 중심·범위
    List<RegionInfo> findRegions();

    // 거래가 없으면 null
    LocalDate findLatestSaleDate();

    // 거래가 없으면 null
    LocalDate findLatestRentDate();
}