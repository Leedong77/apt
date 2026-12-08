package com.apttrade.backend.geocode;

import java.math.BigDecimal;
import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface GeocodeMapper {

    List<GeocodeTarget> findWithoutCoord();

    void updateCoord(@Param("id") long id,
                     @Param("lat") BigDecimal lat,
                     @Param("lng") BigDecimal lng);
}