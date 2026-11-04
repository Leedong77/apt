package com.apttrade.backend.favorite;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

// 찜(관심 단지)을 처리합니다
@Service
public class FavoriteService {

    // 한 회원이 찜할 수 있는 단지의 최대 수
    // 관심 단지 화면은 찜한 단지를 한 번에 요청하는데, 서버는 한 번에 300곳까지만 돌려주기 때문에 같은 값으로 맞춥니다
    // (ComplexService.MAX_COMPLEXES, 화면의 FavoriteContext와 같은 값)
    private static final int MAX_FAVORITES = 300;

    private final FavoriteMapper favoriteMapper;

    public FavoriteService(FavoriteMapper favoriteMapper) {
        this.favoriteMapper = favoriteMapper;
    }

    // 찜한 단지 번호들
    public List<Long> findComplexIds(long memberId) {
        return favoriteMapper.findComplexIds(memberId);
    }

    // 찜하기. 이미 찜한 단지면 그대로 둡니다
    public void add(long memberId, long complexId) {
        if (favoriteMapper.countComplex(complexId) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "단지를 찾을 수 없습니다.");
        }

        // 이미 찜한 단지는 개수 제한과 상관없이 그대로 둡니다
        List<Long> current = favoriteMapper.findComplexIds(memberId);
        if (current.contains(complexId)) {
            return;
        }
        if (current.size() >= MAX_FAVORITES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "관심 단지는 " + MAX_FAVORITES + "곳까지 추가할 수 있습니다.");
        }

        favoriteMapper.insert(memberId, complexId);
    }

    // 찜 빼기. 찜하지 않은 단지여도 오류 없이 넘어갑니다
    public void remove(long memberId, long complexId) {
        favoriteMapper.delete(memberId, complexId);
    }
}
