package com.apttrade.backend.health;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// 서버와 DB 연결 상태를 확인하는 헬스 체크 API
@RestController
public class HealthController {

    private final HealthMapper healthMapper;

    public HealthController(HealthMapper healthMapper) {
        this.healthMapper = healthMapper;
    }

    @GetMapping("/api/health")
    public Map<String, Object> health() {
        // 실제로 DB를 조회합니다. 연결이 안 되면 여기서 예외가 납니다
        int count = healthMapper.countComplexes();

        return Map.of("status", "ok", "complexCount", count);
    }
}