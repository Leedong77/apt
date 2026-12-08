package com.apttrade.backend.member;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// 회원가입, 로그인, 로그인 상태 조회 API
// 로그아웃은 SecurityConfig에서 Spring Security가 처리합니다 (POST /api/auth/logout)
//
// 인증은 세션 방식입니다. 서버에 세션을 만들고 브라우저에는 세션 ID(JSESSIONID 쿠키)만 내려줍니다
@RestController
public class AuthController {

    private final MemberService memberService;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;

    public AuthController(MemberService memberService,
                          AuthenticationManager authenticationManager,
                          SecurityContextRepository securityContextRepository) {
        this.memberService = memberService;
        this.authenticationManager = authenticationManager;
        this.securityContextRepository = securityContextRepository;
    }

    public record Credentials(String username, String password) {
    }

    // 비로그인 상태면 username이 null입니다
    public record Me(String username) {
    }

    // 가입만 하고 로그인은 따로 합니다 (프론트엔드가 로그인 화면으로 이동시킵니다)
    // 예: POST /api/auth/signup  {"username": "tester", "password": "password1"}
    @PostMapping("/api/auth/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public void signup(@RequestBody Credentials body) {
        memberService.signup(body.username(), body.password());
    }

    // 예: POST /api/auth/login  {"username": "tester", "password": "password1"}
    @PostMapping("/api/auth/login")
    public Me login(@RequestBody Credentials body, HttpServletRequest request, HttpServletResponse response) {
        String username = body.username() == null ? "" : body.username().trim();
        String password = body.password() == null ? "" : body.password();

        // 1) Spring Security로 아이디·비밀번호를 검증합니다 (MemberService가 회원을 조회하고 BCrypt로 비교)
        Authentication result;
        try {
            result = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(username, password));
        } catch (BadCredentialsException e) {
            // 아이디가 없는 경우와 비밀번호가 틀린 경우에 같은 401, 같은 메시지로 응답합니다
            // 구분해서 알려주면 가입된 아이디인지가 노출됩니다
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "아이디 또는 비밀번호가 맞지 않습니다.");
        } catch (AuthenticationException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인할 수 없습니다.");
        }

        // 2) 세션에는 비밀번호 해시를 뺀 회원 정보만 저장합니다
        LoginMember member = ((LoginMember) result.getPrincipal()).withoutPassword();
        Authentication loggedIn = UsernamePasswordAuthenticationToken.authenticated(
                member, null, member.getAuthorities());

        // 3) 로그인 전에 쓰던 세션이 있으면 세션 ID를 새로 발급합니다 (세션 고정 공격 방어)
        //    공격자가 미리 심어 둔 세션 ID로 로그인하게 만든 뒤 그 세션을 가로채는 공격을 막습니다
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }

        // 4) 인증 정보를 세션에 저장합니다. 다음 요청부터는 Spring Security가 세션에서 꺼내 씁니다
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(loggedIn);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);

        return new Me(member.username());
    }

    // 프론트엔드가 처음 로드될 때 호출해서 로그인 상태를 확인합니다
    // csrfToken: 토큰을 한 번 읽어야 Spring Security가 CSRF 쿠키(XSRF-TOKEN)를 내려줍니다
    //   프론트엔드는 그 쿠키 값을 로그인·찜 같은 요청에 실어 보냅니다 (SecurityConfig 참고)
    // 예: GET /api/auth/me → {"username": "tester"} 또는 {"username": null}
    @GetMapping("/api/auth/me")
    public Me me(@AuthenticationPrincipal LoginMember member, CsrfToken csrfToken) {
        csrfToken.getToken();
        return new Me(member == null ? null : member.username());
    }
}
