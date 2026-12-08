package com.apttrade.backend.favorite;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.apttrade.backend.member.LoginMember;

// 찜 API. 로그인 사용자만 쓸 수 있습니다 (SecurityConfig)
// 회원 ID를 파라미터로 받지 않고 인증 정보(@AuthenticationPrincipal)에서 꺼내므로, 다른 회원의 찜 목록은 조회도 변경도 할 수 없습니다
@RestController
public class FavoriteController {

    private final FavoriteService favoriteService;

    public FavoriteController(FavoriteService favoriteService) {
        this.favoriteService = favoriteService;
    }

    // 예: GET /api/favorites → [12, 345]
    @GetMapping("/api/favorites")
    public List<Long> list(@AuthenticationPrincipal LoginMember member) {
        return favoriteService.findComplexIds(member.id());
    }

    // 멱등한 요청이라 PUT을 씁니다
    // 예: PUT /api/favorites/12
    @PutMapping("/api/favorites/{complexId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void add(@AuthenticationPrincipal LoginMember member, @PathVariable("complexId") long complexId) {
        favoriteService.add(member.id(), complexId);
    }

    // 예: DELETE /api/favorites/12
    @DeleteMapping("/api/favorites/{complexId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal LoginMember member, @PathVariable("complexId") long complexId) {
        favoriteService.remove(member.id(), complexId);
    }
}
