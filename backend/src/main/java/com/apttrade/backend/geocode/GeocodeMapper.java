package com.apttrade.backend.geocode;

import java.math.BigDecimal;
import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

// 좌표를 구할 단지를 꺼내고, 구한 좌표를 채워 넣는 창구
@Mapper
public interface GeocodeMapper {

    // 아직 좌표가 없는 단지를 전부 꺼냅니다
    List<GeocodeTarget> findWithoutCoord();

    // 단지 하나에 좌표를 채웁니다
    void updateCoord(@Param("id") long id,
                     @Param("lat") BigDecimal lat,
                     @Param("lng") BigDecimal lng);
}