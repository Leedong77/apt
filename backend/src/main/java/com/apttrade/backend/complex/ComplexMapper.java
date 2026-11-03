package com.apttrade.backend.complex;

import java.time.LocalDate;
import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import com.apttrade.backend.trade.RentRow;
import com.apttrade.backend.trade.SaleRow;

// 단지와 그 거래를 DB에서 꺼내는 창구
// 실제 SQL은 resources/mapper/ComplexMapper.xml에 적혀 있습니다
@Mapper
public interface ComplexMapper {

    // ----- 단지 하나 -----

    // 단지 하나의 정보를 꺼냅니다. 없으면 null을 돌려줍니다
    ComplexInfo findById(@Param("complexId") long complexId);

    // 한 단지의 매매 거래를 최신순으로 전부 꺼냅니다
    List<SaleRow> findSales(@Param("complexId") long complexId);

    // 한 단지의 전월세 거래를 최신순으로 전부 꺼냅니다
    List<RentRow> findRents(@Param("complexId") long complexId);

    // ----- 단지 여러 곳 -----

    // 지도 범위 안에 있는 단지를 꺼냅니다. 좌표가 없는 단지는 지도에 찍을 수 없어서 뺍니다
    List<ComplexInfo> findInBounds(@Param("swLat") double swLat,
                                   @Param("swLng") double swLng,
                                   @Param("neLat") double neLat,
                                   @Param("neLng") double neLng,
                                   @Param("limit") int limit);

    // 번호로 단지 여러 곳을 꺼냅니다
    List<ComplexInfo> findByIds(@Param("ids") List<Long> ids);

    // 한 구의 단지를 전부 꺼냅니다 (시연용 파일을 만들 때 씁니다)
    List<ComplexInfo> findBySggCd(@Param("sggCd") String sggCd);

    // 범위 제한 없이 단지를 꺼냅니다 (지도를 못 불러왔을 때 씁니다)
    List<ComplexInfo> findAny(@Param("limit") int limit);

    // 단지를 찾습니다
    // tokens: 검색어를 띄어쓰기로 나눈 조각들 (예: "오포 대성" → ["오포", "대성"]). 조각이 전부 들어 있어야 찾습니다
    // compact: 띄어쓰기를 뺀 검색어 (예: "오포대성"). 결과의 순서를 정할 때 씁니다
    List<ComplexInfo> searchByName(@Param("tokens") List<String> tokens,
                                   @Param("compact") String compact,
                                   @Param("limit") int limit);

    // ----- 단지들의 최근 거래 -----

    // 단지·평형별로 가장 최근 매매를 한 건씩 꺼냅니다 (해제된 거래 제외)
    List<SaleRow> findLatestSalesByGroup(@Param("ids") List<Long> ids);

    // 단지별로 가장 최근 전세를 한 건씩 꺼냅니다
    List<RentRow> findLatestJeonse(@Param("ids") List<Long> ids);

    // 단지별로 가장 최근 월세를 한 건씩 꺼냅니다
    List<RentRow> findLatestMonthly(@Param("ids") List<Long> ids);

    // ----- 지역 -----

    // 단지가 있는 지역들과, 지역마다 단지들의 한가운데 좌표와 퍼져 있는 범위를 꺼냅니다
    List<RegionInfo> findRegions();

    // ----- 기준일 -----

    // 가장 최근 매매 계약일. 거래가 없으면 null
    LocalDate findLatestSaleDate();

    // 가장 최근 전월세 계약일. 거래가 없으면 null
    LocalDate findLatestRentDate();
}