package com.apttrade.backend.geocode;

import java.util.ArrayList;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

// 좌표가 없는 단지의 좌표를 카카오 API로 구해서 저장합니다
@Service
public class GeocodeService {

    private static final Logger log = LoggerFactory.getLogger(GeocodeService.class);

    private static final long PAUSE_MILLIS = 50;

    // 카카오 요청이 연속으로 이만큼 실패하면 중단합니다. 키 문제나 카카오 장애일 가능성이 높아서, 계속 보내도 소용이 없습니다
    private static final int MAX_CONSECUTIVE_ERRORS = 5;

    private final GeocodeMapper geocodeMapper;
    private final KakaoGeocoder kakaoGeocoder;

    public GeocodeService(GeocodeMapper geocodeMapper, KakaoGeocoder kakaoGeocoder) {
        this.geocodeMapper = geocodeMapper;
        this.kakaoGeocoder = kakaoGeocoder;
    }

    // 실패한 단지는 기록만 하고 넘어갑니다. 예외를 밖으로 던지지 않아서, 이 메서드를 호출한 수집 작업이 멈추지 않습니다
    // 실패한 단지는 좌표가 비어 있으므로, 다시 호출하면 그 단지만 다시 시도합니다
    public GeocodeResult geocodeAll() {
        List<GeocodeTarget> targets = geocodeMapper.findWithoutCoord();

        int updated = 0;
        int consecutiveErrors = 0;
        List<String> failed = new ArrayList<>();

        for (GeocodeTarget target : targets) {
            // 지번이 없으면 "숭인동"까지만 조회하게 되어 동 중심 좌표가 나옵니다
            // 틀린 위치에 단지를 표시하느니 좌표 없이 두는 편이 낫습니다
            if (target.jibun() == null || target.jibun().isBlank()) {
                failed.add(target.aptNm() + " (지번 없음)");
                continue;
            }

            // 예: "서울 종로구 숭인동 766"
            String address = target.sidoNm() + " " + target.sggNm() + " " + target.umdNm() + " " + target.jibun();

            KakaoGeocoder.Coord coord;
            try {
                coord = kakaoGeocoder.find(address);
                consecutiveErrors = 0;
            } catch (Exception e) {
                // 네트워크 오류나 카카오 오류: 이 단지는 건너뛰고 다음 단지로 넘어갑니다
                log.warn("좌표 요청 실패 complexId={} address={}", target.id(), address, e);
                failed.add(target.aptNm() + " (요청 실패: " + e.getMessage() + ")");
                consecutiveErrors++;

                if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
                    failed.add("카카오 요청이 연달아 실패해서 좌표 구하기를 멈췄습니다. 나중에 다시 실행하면 남은 단지만 이어서 구합니다.");
                    break;
                }
                pause();
                continue;
            }

            if (coord == null) {
                failed.add(target.aptNm() + " (" + address + ")");
            } else {
                geocodeMapper.updateCoord(target.id(), coord.lat(), coord.lng());
                updated++;
            }

            pause();
        }

        log.info("좌표 구하기 대상={} 성공={} 실패={}", targets.size(), updated, failed.size());
        return new GeocodeResult(targets.size(), updated, failed);
    }

    private void pause() {
        try {
            Thread.sleep(PAUSE_MILLIS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}