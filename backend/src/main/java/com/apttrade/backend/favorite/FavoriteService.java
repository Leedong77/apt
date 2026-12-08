package com.apttrade.backend.favorite;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FavoriteService {

    // 회원당 찜 상한
    // 관심 단지 화면은 찜한 단지를 한 번에 요청하는데, 서버가 한 번에 300곳까지만 반환하므로 같은 값으로 맞춥니다
    // (ComplexService.MAX_COMPLEXES, 프론트엔드의 FavoriteContext와 같은 값)
    private static final int MAX_FAVORITES = 300;

    private final FavoriteMapper favoriteMapper;

    public FavoriteService(FavoriteMapper favoriteMapper) {
        this.favoriteMapper = favoriteMapper;
    }

    public List<Long> findComplexIds(long memberId) {
        return favoriteMapper.findComplexIds(memberId);
    }

    public void add(long memberId, long complexId) {
        if (favoriteMapper.countComplex(complexId) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "단지를 찾을 수 없습니다.");
        }

        // 이미 찜한 단지는 개수 제한과 상관없이 그대로 둡니다
        if (favoriteMapper.exists(memberId, complexId) > 0) {
            return;
        }

        // 개수 확인과 저장을 SQL 한 문장으로 합니다 (조회 후 저장하면 동시 요청이 한도를 넘길 수 있음)
        int inserted = favoriteMapper.insertIfUnderLimit(memberId, complexId, MAX_FAVORITES);

        // 0이면 한도에 걸렸거나, 그 사이 다른 요청이 같은 단지를 먼저 찜한 것입니다
        if (inserted == 0 && favoriteMapper.exists(memberId, complexId) == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "관심 단지는 " + MAX_FAVORITES + "곳까지 추가할 수 있습니다.");
        }
    }

    // 찜하지 않은 단지여도 오류 없이 넘어갑니다
    public void remove(long memberId, long complexId) {
        favoriteMapper.delete(memberId, complexId);
    }
}
