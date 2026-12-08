package com.apttrade.backend.geocode;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

// 좌표 변환을 실행하는 관리용 API
//
// apttrade.admin.enabled=true일 때만 빈으로 등록됩니다
// 이 설정은 로컬 application-secret.properties에만 있어서, 배포 서버에서는 이 API가 없습니다
@RestController
@ConditionalOnProperty(name = "apttrade.admin.enabled", havingValue = "true")
public class GeocodeController {

    private final GeocodeService geocodeService;

    public GeocodeController(GeocodeService geocodeService) {
        this.geocodeService = geocodeService;
    }

    // 좌표가 없는 모든 단지의 좌표를 구해서 저장합니다
    // DB를 변경하는 API라 POST입니다 (CSRF 검증을 거칩니다)
    // 예: POST /api/collect/geocode
    @PostMapping("/api/collect/geocode")
    public GeocodeResult geocode() {
        return geocodeService.geocodeAll();
    }
}