-- 아파트 실거래가 프로젝트 테이블 (MySQL)

CREATE DATABASE IF NOT EXISTS realestate DEFAULT CHARACTER SET utf8mb4;
USE realestate;

-- 단지 표
CREATE TABLE apt_complex (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    apt_seq    VARCHAR(20)  NOT NULL UNIQUE,
    apt_name   VARCHAR(100) NOT NULL,
    sgg_cd     CHAR(5)      NOT NULL,
    umd_name   VARCHAR(50),
    jibun      VARCHAR(20),
    road_name  VARCHAR(100),
    build_year INT,
    latitude   DECIMAL(10,7),
    longitude  DECIMAL(10,7)
);

-- 거래 표
CREATE TABLE apt_trade (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    complex_id   BIGINT NOT NULL,
    deal_date    DATE NOT NULL,
    deal_amount  INT NOT NULL,
    exclu_area   DECIMAL(7,2),
    floor        INT,
    dealing_type VARCHAR(10),
    cancel_yn    CHAR(1),
    cancel_date  DATE,
    FOREIGN KEY (complex_id) REFERENCES apt_complex(id)
);