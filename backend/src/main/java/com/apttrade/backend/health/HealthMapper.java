package com.apttrade.backend.health;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

// DB에 SQL을 보내는 창구
// @Mapper를 붙이면 MyBatis가 이 인터페이스의 실제 동작을 대신 만들어 줍니다
@Mapper
public interface HealthMapper {

    // 단지 표에 몇 줄이 있는지 셉니다. DB와 연결이 되는지 확인하는 용도입니다
    @Select("SELECT COUNT(*) FROM apt_complex")
    int countComplexes();
}