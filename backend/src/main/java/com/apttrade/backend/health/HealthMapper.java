package com.apttrade.backend.health;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface HealthMapper {

    // DB 연결 확인용 쿼리
    @Select("SELECT COUNT(*) FROM apt_complex")
    int countComplexes();
}