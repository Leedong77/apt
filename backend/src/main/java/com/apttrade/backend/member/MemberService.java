package com.apttrade.backend.member;

import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

// 회원가입을 처리하고, 로그인 시 Spring Security에 회원 정보를 제공합니다 (UserDetailsService)
@Service
public class MemberService implements UserDetailsService {

    // 아이디: 영문·숫자 4~20자 (프론트엔드의 회원가입 검증과 같은 규칙)
    private static final Pattern USERNAME = Pattern.compile("[a-zA-Z0-9]{4,20}");

    // 비밀번호 길이 (글자 수)
    private static final int PASSWORD_MIN = 8;
    private static final int PASSWORD_MAX = 64;

    // BCrypt 입력 한도(바이트). 이보다 긴 비밀번호는 BCrypt가 처리하지 못합니다
    // 영문·숫자는 한 글자가 1바이트라 64자면 충분하지만, 한글은 한 글자가 3바이트라 25자만 돼도 넘습니다
    // 그래서 글자 수와 별도로 바이트 수도 검증합니다 (프론트엔드의 회원가입 검증과 같은 규칙)
    private static final int PASSWORD_MAX_BYTES = 72;

    private final MemberMapper memberMapper;
    private final PasswordEncoder passwordEncoder;

    public MemberService(MemberMapper memberMapper, PasswordEncoder passwordEncoder) {
        this.memberMapper = memberMapper;
        this.passwordEncoder = passwordEncoder;
    }

    // 비밀번호는 BCrypt 해시만 저장합니다
    public void signup(String username, String password) {
        if (username == null || !USERNAME.matcher(username).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "아이디는 영문과 숫자로 4~20자여야 합니다.");
        }
        if (password == null || password.length() < PASSWORD_MIN || password.length() > PASSWORD_MAX) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "비밀번호는 " + PASSWORD_MIN + "~" + PASSWORD_MAX + "자여야 합니다.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > PASSWORD_MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "비밀번호가 너무 깁니다. 한글은 24자까지 쓸 수 있습니다.");
        }

        // 아이디 중복을 먼저 조회하지 않고 바로 INSERT합니다
        // 조회 후 INSERT하면 그 사이에 다른 요청이 같은 아이디로 가입할 수 있습니다 (경쟁 조건)
        // 최종 방어는 DB의 유니크 제약(uk_member_username)입니다
        try {
            memberMapper.insert(username, passwordEncoder.encode(password));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 사용 중인 아이디입니다.");
        }
    }

    // 로그인 시 Spring Security가 호출합니다. 비밀번호 비교는 Spring Security가 합니다
    @Override
    public UserDetails loadUserByUsername(String username) {
        LoginMember member = memberMapper.findByUsername(username);
        if (member == null) {
            throw new UsernameNotFoundException("회원이 없습니다.");
        }
        return member;
    }
}
