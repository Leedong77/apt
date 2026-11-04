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

// 찜 주소를 담당합니다. 로그인한 사람만 쓸 수 있습니다 (SecurityConfig)
// @AuthenticationPrincipal: 지금 로그인한 회원을 Spring Security가 넣어 줍니다
//   회원 번호를 주소로 받지 않고 로그인 정보에서 꺼내므로, 남의 찜 목록은 볼 수도 바꿀 수도 없습니다
@RestController
public class FavoriteController {

    private final FavoriteService favoriteService;

    public FavoriteController(FavoriteService favoriteService) {
        this.favoriteService = favoriteService;
    }

    // 내가 찜한 단지 번호들
    // 예: GET /api/favorites → [12, 345]
    @GetMapping("/api/favorites")
    public List<Long> list(@AuthenticationPrincipal LoginMember member) {
        return favoriteService.findComplexIds(member.id());
    }

    // 찜하기. 같은 요청을 여러 번 보내도 결과가 같아서 PUT을 씁니다
    // 예: PUT /api/favorites/12
    @PutMapping("/api/favorites/{complexId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void add(@AuthenticationPrincipal LoginMember member, @PathVariable("complexId") long complexId) {
        favoriteService.add(member.id(), complexId);
    }

    // 찜 빼기
    // 예: DELETE /api/favorites/12
    @DeleteMapping("/api/favorites/{complexId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal LoginMember member, @PathVariable("complexId") long complexId) {
        favoriteService.remove(member.id(), complexId);
    }
}
