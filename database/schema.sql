-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: pastry_menu
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `adicionais`
--

DROP TABLE IF EXISTS `adicionais`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `adicionais` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `grupo_adicional_id` bigint unsigned NOT NULL,
  `nome` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `acrescimo_preco` decimal(10,2) NOT NULL DEFAULT '0.00',
  `ativo` tinyint(1) NOT NULL DEFAULT '1',
  `ordem_exibicao` smallint unsigned NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_adicionais_id_grupo` (`id`,`grupo_adicional_id`,`estabelecimento_id`),
  UNIQUE KEY `uk_adicionais_id_estabelecimento` (`id`,`estabelecimento_id`),
  KEY `ix_adicionais_grupo` (`grupo_adicional_id`,`ativo`),
  KEY `fk_adicionais_grupo` (`grupo_adicional_id`,`estabelecimento_id`),
  CONSTRAINT `fk_adicionais_grupo` FOREIGN KEY (`grupo_adicional_id`, `estabelecimento_id`) REFERENCES `grupos_adicionais` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_adicionais_preco` CHECK ((`acrescimo_preco` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `adicionais_item_pedido`
--

DROP TABLE IF EXISTS `adicionais_item_pedido`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `adicionais_item_pedido` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `item_pedido_id` bigint unsigned NOT NULL,
  `adicional_id` bigint unsigned DEFAULT NULL,
  `nome_adicional_registrado` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `acrescimo_registrado` decimal(10,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`id`),
  KEY `ix_adicionais_item_pedido` (`item_pedido_id`),
  KEY `fk_adicionais_item_pedido_item` (`item_pedido_id`,`estabelecimento_id`),
  KEY `fk_adicionais_item_pedido_adicional` (`adicional_id`,`estabelecimento_id`),
  CONSTRAINT `fk_adicionais_item_pedido_adicional` FOREIGN KEY (`adicional_id`, `estabelecimento_id`) REFERENCES `adicionais` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_adicionais_item_pedido_item` FOREIGN KEY (`item_pedido_id`, `estabelecimento_id`) REFERENCES `itens_pedido` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_adicionais_item_preco` CHECK ((`acrescimo_registrado` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `categorias`
--

DROP TABLE IF EXISTS `categorias`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categorias` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `nome` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descricao` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ordem_exibicao` smallint unsigned NOT NULL DEFAULT '0',
  `ativo` tinyint(1) NOT NULL DEFAULT '1',
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_categorias_nome` (`estabelecimento_id`,`nome`),
  UNIQUE KEY `uk_categorias_id_estabelecimento` (`id`,`estabelecimento_id`),
  CONSTRAINT `fk_categorias_estabelecimento` FOREIGN KEY (`estabelecimento_id`) REFERENCES `estabelecimentos` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `convites_equipe`
--

DROP TABLE IF EXISTS `convites_equipe`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `convites_equipe` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `codigo_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `criado_por_usuario_id` bigint unsigned NOT NULL,
  `usado_por_usuario_id` bigint unsigned DEFAULT NULL,
  `expira_em_ms` bigint unsigned NOT NULL,
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `usado_em` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_convites_codigo_hash` (`codigo_hash`),
  KEY `ix_convites_estabelecimento` (`estabelecimento_id`,`expira_em_ms`),
  KEY `fk_convites_criador` (`criado_por_usuario_id`,`estabelecimento_id`),
  KEY `fk_convites_usuario` (`usado_por_usuario_id`,`estabelecimento_id`),
  CONSTRAINT `fk_convites_criador` FOREIGN KEY (`criado_por_usuario_id`, `estabelecimento_id`) REFERENCES `usuarios` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_convites_estabelecimento` FOREIGN KEY (`estabelecimento_id`) REFERENCES `estabelecimentos` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_convites_usuario` FOREIGN KEY (`usado_por_usuario_id`, `estabelecimento_id`) REFERENCES `usuarios` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `estabelecimentos`
--

DROP TABLE IF EXISTS `estabelecimentos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `estabelecimentos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `nome` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `identificador_url` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `telefone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ativo` tinyint(1) NOT NULL DEFAULT '1',
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_estabelecimentos_identificador` (`identificador_url`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `grupos_adicionais`
--

DROP TABLE IF EXISTS `grupos_adicionais`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `grupos_adicionais` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `nome` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `minimo_selecoes` tinyint unsigned NOT NULL DEFAULT '0',
  `maximo_selecoes` tinyint unsigned NOT NULL DEFAULT '1',
  `ativo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_grupos_adicionais_id_est` (`id`,`estabelecimento_id`),
  KEY `fk_grupos_adicionais_est` (`estabelecimento_id`),
  CONSTRAINT `fk_grupos_adicionais_est` FOREIGN KEY (`estabelecimento_id`) REFERENCES `estabelecimentos` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_grupos_adicionais_selecoes` CHECK ((`maximo_selecoes` >= `minimo_selecoes`))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `historico_situacoes_pedido`
--

DROP TABLE IF EXISTS `historico_situacoes_pedido`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `historico_situacoes_pedido` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `pedido_id` bigint unsigned NOT NULL,
  `alterado_por_usuario_id` bigint unsigned DEFAULT NULL,
  `situacao_anterior` enum('recebido','em_preparo','pronto','cliente_avisado','finalizado','cancelado') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `situacao_nova` enum('recebido','em_preparo','pronto','cliente_avisado','finalizado','cancelado') COLLATE utf8mb4_unicode_ci NOT NULL,
  `observacao` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_historico_pedido` (`pedido_id`,`criado_em`),
  KEY `fk_historico_pedido` (`pedido_id`,`estabelecimento_id`),
  KEY `fk_historico_usuario` (`alterado_por_usuario_id`,`estabelecimento_id`),
  CONSTRAINT `fk_historico_pedido` FOREIGN KEY (`pedido_id`, `estabelecimento_id`) REFERENCES `pedidos` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_historico_usuario` FOREIGN KEY (`alterado_por_usuario_id`, `estabelecimento_id`) REFERENCES `usuarios` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `itens_pedido`
--

DROP TABLE IF EXISTS `itens_pedido`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `itens_pedido` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `pedido_id` bigint unsigned NOT NULL,
  `produto_id` bigint unsigned DEFAULT NULL,
  `variante_produto_id` bigint unsigned DEFAULT NULL,
  `nome_produto_registrado` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nome_variante_registrada` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `preco_unitario` decimal(10,2) NOT NULL,
  `quantidade` smallint unsigned NOT NULL,
  `observacoes` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `valor_total_item` decimal(10,2) NOT NULL,
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_itens_pedido_id_est` (`id`,`estabelecimento_id`),
  KEY `ix_itens_pedido` (`pedido_id`),
  KEY `fk_itens_pedido_pedido` (`pedido_id`,`estabelecimento_id`),
  KEY `fk_itens_pedido_produto` (`produto_id`,`estabelecimento_id`),
  KEY `fk_itens_pedido_variante` (`variante_produto_id`,`produto_id`,`estabelecimento_id`),
  CONSTRAINT `fk_itens_pedido_pedido` FOREIGN KEY (`pedido_id`, `estabelecimento_id`) REFERENCES `pedidos` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_itens_pedido_produto` FOREIGN KEY (`produto_id`, `estabelecimento_id`) REFERENCES `produtos` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_itens_pedido_variante` FOREIGN KEY (`variante_produto_id`, `produto_id`, `estabelecimento_id`) REFERENCES `variantes_produto` (`id`, `produto_id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_itens_pedido_valores` CHECK (((`quantidade` > 0) and (`preco_unitario` >= 0) and (`valor_total_item` >= 0)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `pagamentos`
--

DROP TABLE IF EXISTS `pagamentos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pagamentos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `pedido_id` bigint unsigned NOT NULL,
  `metodo` enum('dinheiro','pix','credito','debito') COLLATE utf8mb4_unicode_ci NOT NULL,
  `situacao` enum('pendente','pago','falhou','estornado','cancelado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pendente',
  `valor` decimal(10,2) NOT NULL,
  `referencia_transacao` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pago_em` timestamp NULL DEFAULT NULL,
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_pagamentos_pedido_situacao` (`pedido_id`,`situacao`),
  KEY `fk_pagamentos_pedido` (`pedido_id`,`estabelecimento_id`),
  CONSTRAINT `fk_pagamentos_pedido` FOREIGN KEY (`pedido_id`, `estabelecimento_id`) REFERENCES `pedidos` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_pagamentos_valor` CHECK ((`valor` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `pedidos`
--

DROP TABLE IF EXISTS `pedidos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pedidos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `numero_pedido` int unsigned NOT NULL,
  `celular_cliente` char(11) COLLATE utf8mb4_unicode_ci NOT NULL,
  `preferencia_pagamento` enum('caixa','maquininha') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'caixa',
  `origem` enum('cardapio_digital','equipe') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'cardapio_digital',
  `situacao` enum('recebido','em_preparo','pronto','cliente_avisado','finalizado','cancelado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'recebido',
  `observacoes` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `subtotal` decimal(10,2) NOT NULL DEFAULT '0.00',
  `valor_desconto` decimal(10,2) NOT NULL DEFAULT '0.00',
  `valor_total` decimal(10,2) NOT NULL DEFAULT '0.00',
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_pedidos_numero` (`estabelecimento_id`,`numero_pedido`),
  UNIQUE KEY `uk_pedidos_id_estabelecimento` (`id`,`estabelecimento_id`),
  KEY `ix_pedidos_celular` (`estabelecimento_id`,`celular_cliente`,`criado_em`),
  KEY `ix_pedidos_situacao` (`estabelecimento_id`,`situacao`,`atualizado_em`),
  CONSTRAINT `fk_pedidos_estabelecimento` FOREIGN KEY (`estabelecimento_id`) REFERENCES `estabelecimentos` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_pedidos_celular` CHECK ((char_length(`celular_cliente`) = 11)),
  CONSTRAINT `ck_pedidos_valores` CHECK (((`subtotal` >= 0) and (`valor_desconto` >= 0) and (`valor_total` >= 0) and (`valor_total` = (`subtotal` - `valor_desconto`))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `produtos`
--

DROP TABLE IF EXISTS `produtos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `produtos` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `categoria_id` bigint unsigned DEFAULT NULL,
  `nome` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descricao` text COLLATE utf8mb4_unicode_ci,
  `preco_base` decimal(10,2) NOT NULL,
  `url_imagem` varchar(2048) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ordem_exibicao` smallint unsigned NOT NULL DEFAULT '0',
  `disponivel` tinyint(1) NOT NULL DEFAULT '1',
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_produtos_id_estabelecimento` (`id`,`estabelecimento_id`),
  KEY `ix_produtos_cardapio` (`estabelecimento_id`,`disponivel`,`ordem_exibicao`),
  KEY `fk_produtos_categoria` (`categoria_id`,`estabelecimento_id`),
  CONSTRAINT `fk_produtos_categoria` FOREIGN KEY (`categoria_id`, `estabelecimento_id`) REFERENCES `categorias` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_produtos_estabelecimento` FOREIGN KEY (`estabelecimento_id`) REFERENCES `estabelecimentos` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_produtos_preco` CHECK ((`preco_base` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `produtos_grupos_adicionais`
--

DROP TABLE IF EXISTS `produtos_grupos_adicionais`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `produtos_grupos_adicionais` (
  `estabelecimento_id` bigint unsigned NOT NULL,
  `produto_id` bigint unsigned NOT NULL,
  `grupo_adicional_id` bigint unsigned NOT NULL,
  `ordem_exibicao` smallint unsigned NOT NULL DEFAULT '0',
  PRIMARY KEY (`produto_id`,`grupo_adicional_id`),
  KEY `fk_produtos_grupos_produto` (`produto_id`,`estabelecimento_id`),
  KEY `fk_produtos_grupos_grupo` (`grupo_adicional_id`,`estabelecimento_id`),
  CONSTRAINT `fk_produtos_grupos_grupo` FOREIGN KEY (`grupo_adicional_id`, `estabelecimento_id`) REFERENCES `grupos_adicionais` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_produtos_grupos_produto` FOREIGN KEY (`produto_id`, `estabelecimento_id`) REFERENCES `produtos` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `usuarios`
--

DROP TABLE IF EXISTS `usuarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `usuarios` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `nome` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(254) COLLATE utf8mb4_unicode_ci NOT NULL,
  `hash_senha` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `funcao` enum('proprietario','gerente','atendente') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'atendente',
  `ativo` tinyint(1) NOT NULL DEFAULT '1',
  `criado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_usuarios_estabelecimento_email` (`estabelecimento_id`,`email`),
  UNIQUE KEY `uk_usuarios_id_estabelecimento` (`id`,`estabelecimento_id`),
  CONSTRAINT `fk_usuarios_estabelecimento` FOREIGN KEY (`estabelecimento_id`) REFERENCES `estabelecimentos` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `variantes_produto`
--

DROP TABLE IF EXISTS `variantes_produto`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `variantes_produto` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `estabelecimento_id` bigint unsigned NOT NULL,
  `produto_id` bigint unsigned NOT NULL,
  `nome` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `preco_variante` decimal(10,2) DEFAULT NULL,
  `ativo` tinyint(1) NOT NULL DEFAULT '1',
  `ordem_exibicao` smallint unsigned NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_variantes_id_produto` (`id`,`produto_id`,`estabelecimento_id`),
  KEY `ix_variantes_produto` (`produto_id`,`ativo`),
  KEY `fk_variantes_produto` (`produto_id`,`estabelecimento_id`),
  CONSTRAINT `fk_variantes_produto` FOREIGN KEY (`produto_id`, `estabelecimento_id`) REFERENCES `produtos` (`id`, `estabelecimento_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_variantes_preco` CHECK (((`preco_variante` is null) or (`preco_variante` >= 0)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-10-29 14:52:52
