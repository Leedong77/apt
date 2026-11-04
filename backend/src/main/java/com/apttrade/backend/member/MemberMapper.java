package com.apttrade.backend.member;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

// 회원 표를 다루는 창구
// 실제 SQL은 resources/mapper/MemberMapper.xml에 적혀 있습니다
@Mapper
public interface MemberMapper {

    // 아이디로 회원을 찾습니다. 없으면 null
    LoginMember findByUsername(@Param("username") String username);

    // 회원을 새로 넣습니다. 같은 아이디가 이미 있으면 DB가 막아서 오류(DuplicateKeyException)가 납니다
    void insert(@Param("username") String username, @Param("passwordHash") String passwordHash);
}
