CREATE DATABASE IF NOT EXISTS portal_energia
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE portal_energia;

CREATE TABLE IF NOT EXISTS dim_subsistema (
    subsistema_id VARCHAR(2) PRIMARY KEY,
    nome VARCHAR(50) NOT NULL
);

INSERT IGNORE INTO dim_subsistema VALUES
    ('N', 'Norte'), ('NE', 'Nordeste'), ('S', 'Sul'), ('SE', 'Sudeste/Centro-Oeste');

CREATE TABLE IF NOT EXISTS fato_carga_diaria (
    data DATE NOT NULL,
    subsistema_id VARCHAR(2) NOT NULL,
    carga_mwmed DECIMAL(12,3) NOT NULL,
    energia_mwh DECIMAL(14,3) NOT NULL,
    PRIMARY KEY (data, subsistema_id),
    INDEX idx_subsistema_data (subsistema_id, data),
    FOREIGN KEY (subsistema_id) REFERENCES dim_subsistema(subsistema_id)
);

CREATE OR REPLACE VIEW vw_carga_mensal AS
SELECT YEAR(data) AS ano,
       MONTH(data) AS mes,
       subsistema_id,
       SUM(energia_mwh) AS energia_mwh,
       AVG(carga_mwmed) AS carga_media_mw,
       COUNT(*) AS dias
FROM fato_carga_diaria
GROUP BY YEAR(data), MONTH(data), subsistema_id;

CREATE TABLE IF NOT EXISTS previsao_mensal (
    subsistema_id VARCHAR(5) NOT NULL,
    mes_ref DATE NOT NULL,
    tipo ENUM('teste','futuro') NOT NULL,
    previsto_gwh DECIMAL(12,1) NOT NULL,
    inf80_gwh DECIMAL(12,1) NOT NULL,
    sup80_gwh DECIMAL(12,1) NOT NULL,
    baseline_gwh DECIMAL(12,1) NULL,
    real_gwh DECIMAL(12,1) NULL,
    PRIMARY KEY (subsistema_id, mes_ref, tipo)
);

CREATE TABLE IF NOT EXISTS previsao_metricas (
    subsistema_id VARCHAR(5) PRIMARY KEY,
    metodo VARCHAR(40) NOT NULL,
    janelas INT NOT NULL,
    mape_modelo DECIMAL(6,2) NOT NULL,
    mape_baseline DECIMAL(6,2) NOT NULL,
    mae_modelo_gwh DECIMAL(10,1) NOT NULL,
    mae_baseline_gwh DECIMAL(10,1) NOT NULL,
    treino_inicio DATE NOT NULL,
    treino_fim DATE NOT NULL,
    teste_inicio DATE NOT NULL,
    gerado_em DATETIME NOT NULL,
    cobertura DECIMAL(5,1) NULL
);

-- Usuário só de leitura para o portal (troque a senha antes de rodar)
-- CREATE USER 'portal_leitura'@'localhost' IDENTIFIED BY 'TROQUE_ESTA_SENHA';
-- GRANT SELECT ON portal_energia.* TO 'portal_leitura'@'localhost';