package com.apttrade.backend.common;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

// 오류 응답을 한 가지 형식(RFC 9457 ProblemDetail: status, title, detail)으로 맞춥니다
// - 400·404·405 같은 요청 오류와 ResponseStatusException은 Spring이 같은 형식으로 변환합니다 (부모 클래스)
// - 그 밖의 예외는 원인을 서버 로그에만 남기고, 응답에는 DB 오류 문구 같은 내부 정보를 싣지 않습니다
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception e) {
        log.error("처리하지 못한 예외", e);
        return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
                "서버 오류가 발생했습니다. 잠시 뒤 다시 시도하세요.");
    }
}
