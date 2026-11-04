package com.apttrade.backend.member;

import java.util.Collection;
import java.util.List;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

// 로그인한 회원 한 명
// Spring Security가 "지금 로그인한 사람"으로 들고 다니는 값입니다. 세션에 저장되어 요청마다 꺼내 씁니다
// UserDetails: Spring Security가 정한 "사용자" 모양. 아이디, 비밀번호, 권한을 알려주는 함수를 갖춰야 합니다
public record LoginMember(
        long id,              // 회원 번호 (찜을 저장할 때 씁니다)
        String username,      // 아이디
        String passwordHash   // 비밀번호를 되돌릴 수 없게 바꾼 값. 로그인할 때 맞춰 보는 데만 씁니다
) implements UserDetails {

    // 회원마다 권한을 나누지 않아서 빈 목록입니다 (관리자 기능이 생기면 여기에 ROLE_ADMIN 등을 넣습니다)
    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of();
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return username;
    }

    // 비밀번호 해시를 뺀 값. 로그인 확인이 끝난 뒤 세션에는 이 값을 넣습니다 (AuthController)
    // 세션에 비밀번호 해시를 들고 다닐 이유가 없기 때문입니다
    public LoginMember withoutPassword() {
        return new LoginMember(id, username, null);
    }

    // 로그 등에 찍혀도 비밀번호 해시가 보이지 않게 합니다
    @Override
    public String toString() {
        return "LoginMember[id=" + id + ", username=" + username + "]";
    }
}
