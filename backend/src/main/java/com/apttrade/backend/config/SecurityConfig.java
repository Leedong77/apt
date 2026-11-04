package com.apttrade.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

import com.apttrade.backend.member.MemberService;

// 로그인과 보안 설정
//
// [누가 무엇을 할 수 있나]
//   찜(/api/favorites)은 로그인한 사람만, 나머지(지도, 목록, 시장 동향 등)는 누구나 볼 수 있습니다
//   로그인하지 않고 찜 주소를 부르면 로그인 화면으로 보내지 않고 401(로그인 필요)로만 답합니다. 화면 이동은 React가 합니다
//
// [CSRF 방어]
//   세션 방식은 브라우저가 쿠키를 자동으로 보내기 때문에, 다른 사이트가 몰래 우리 서버로 요청을 보내게 만들 수 있습니다
//   (예: 나쁜 사이트에 들어갔더니 내 찜 목록이 바뀜)
//   그래서 서버가 XSRF-TOKEN 쿠키에 무작위 값을 넣어 주고, 화면은 바꾸는 요청(POST, PUT, DELETE)마다 그 값을 머리말(X-XSRF-TOKEN)에 실어 보냅니다
//   다른 사이트는 우리 쿠키 값을 읽을 수 없어서 머리말을 맞출 수 없습니다
//   spa(): React 같은 화면에 맞춘 Spring Security의 기본 묶음입니다
@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   SecurityContextRepository securityContextRepository) throws Exception {
        http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/favorites/**", "/api/favorites").authenticated()
                        .anyRequest().permitAll())
                .csrf(csrf -> csrf.spa())
                // 로그인 정보는 세션에 저장합니다. AuthController가 로그인할 때 같은 저장소를 씁니다
                .securityContext(context -> context.securityContextRepository(securityContextRepository))
                // Spring Security가 기본으로 만드는 로그인 화면과 브라우저 팝업 로그인은 쓰지 않습니다
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                // 로그인이 필요한 주소에 로그인 없이 오면 401로 답합니다
                .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                // 로그아웃: POST /api/auth/logout. 세션을 지우고 204(내용 없음)로 답합니다
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)));

        return http.build();
    }

    // 로그인 정보를 세션에 저장하는 곳
    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    // 비밀번호를 되돌릴 수 없게 바꾸는 도구. 같은 비밀번호도 매번 다른 값이 나오고(소금), 일부러 느리게 계산해서 마구 대입하기 어렵습니다
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // 아이디·비밀번호 확인을 맡는 도구. 회원은 MemberService에서 찾고, 비밀번호는 BCrypt로 비교합니다
    @Bean
    public AuthenticationManager authenticationManager(MemberService memberService, PasswordEncoder passwordEncoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(memberService);
        provider.setPasswordEncoder(passwordEncoder);
        return new ProviderManager(provider);
    }
}
