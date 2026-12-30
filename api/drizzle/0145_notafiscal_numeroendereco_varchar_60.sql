-- NF-e nro aceita até 60 caracteres. entidade.numeroendereco já é varchar(20)
-- desde 0059; notafiscal ainda estava em varchar(6) e rejeitava valores como "APART 303".
ALTER TABLE "notafiscal" ALTER COLUMN "numeroendereco" TYPE varchar(60);
ALTER TABLE "notafiscal" ALTER COLUMN "numeroenderecoentrega" TYPE varchar(60);
ALTER TABLE "notafiscal" ALTER COLUMN "numeroenderecotransportadora" TYPE varchar(60);
